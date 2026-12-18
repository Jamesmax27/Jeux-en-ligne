/*
 * 50-partie : la partie en cours. Commandes (manette au doigt, boutons Tir et Bonus, clavier), ordres
 * envoyés au moteur, caméra qui suit son hélico, image de chaque instant (26-rendu), sons et effets tirés
 * des événements de la simulation, tableau de bord (temps, points, vie, chauffe, bonus, objectif), radar,
 * fil des abattus, fin de manche. Fond animé des menus : une vraie partie entre robots (vitrine).
 */
(function () {
  'use strict';
  var RR = window.RR, D = RR.D, O = RR.O, T = RR.T, $ = RR.$, montrer = RR.montrer, creer = RR.creer, vider = RR.vider;
  var TR = RR.TR, SIM = RR.SIM, EV = D.EV, F = D.F, SEC = D.SEC;
  var TAU = Math.PI * 2;
  var cv = $('monde'), g = cv.getContext('2d');
  var M = null;                       // partie affichée : { info, camp, vu, dernierId, ... }
  var cam = { x: 1100, y: 700, z: 1 }, secousse = 0, flashEcran = 0, hautHud = 96, mesureHud = 0;
  var vw = 0, vh = 0, dpr = 1, tDernier = 0, tTotal = 0;
  var flashs = {}, apparitions = {};

  function partie() { return RR.partie; }

  // ------------------------------------------------------------------------------------------------
  // Taille de l'écran et zoom
  // ------------------------------------------------------------------------------------------------
  function ajuster() {
    var w = window.innerWidth, h = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w !== vw || h !== vh || cv.width !== Math.round(w * dpr)) {
      vw = w; vh = h;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    // On voit environ 820 × 620 px du monde, et au moins 620 px en largeur (téléphone debout).
    var z = Math.sqrt(vw * vh / (820 * 620));
    z = Math.min(z, vw / 620);
    cam.z = Math.max(0.5, Math.min(1.35, z));
    // Hauteur cachée par le bandeau du haut : la caméra peut monter d'autant au-dessus de l'arène,
    // pour qu'un hélico qui frôle le plafond reste visible.
    if (--mesureHud <= 0) {
      mesureHud = 30;
      var r = $('radar').getBoundingClientRect();
      hautHud = r.bottom > 0 ? Math.min(vh * 0.3, r.bottom + 6) : 96;
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Commandes
  // ------------------------------------------------------------------------------------------------
  var joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, touches = {}, tirBouton = false, tirClavier = false;
  var envoye = { d: -1, f: -1, ti: -1, quand: 0 }, voulu = { d: 0, f: 0, ti: 0 }, joyUtilise = false;
  var R_JOY = 54;

  function directionDe(dx, dy) {
    var a = Math.atan2(dy, dx);
    return ((Math.round(a / TAU * 64) % 64) + 64) % 64 + 1;
  }
  function calculerVoulu() {
    var d = 0, f = 0;
    if (joy.id !== null) {
      var dx = joy.x - joy.ox, dy = joy.y - joy.oy, m = Math.hypot(dx, dy) / R_JOY;
      if (m >= 0.15) { d = directionDe(dx, dy); f = m < 0.35 ? 1 : m < 0.55 ? 2 : m < 0.8 ? 3 : 4; }
    } else {
      var kx = (touches.d ? 1 : 0) - (touches.g ? 1 : 0), ky = (touches.b ? 1 : 0) - (touches.h ? 1 : 0);
      if (kx || ky) { d = directionDe(kx, ky); f = 4; }
    }
    voulu.d = d; voulu.f = d ? f : 0; voulu.ti = tirBouton || tirClavier ? 1 : 0;
  }
  // Ordres : seulement quand la commande change (au plus un pilotage par tick), et de nouveau si l'état
  // ne suit pas (instantané, reprise) au bout d'une demi-seconde.
  function envoyerOrdres(maintenant) {
    var p = partie();
    if (!M || !p || !p.etat || M.spectateur) return;
    calculerVoulu();
    var h = p.etat.h[M.camp];
    if (!h) return;
    var change = voulu.d !== envoye.d || voulu.f !== envoye.f;
    var derive = maintenant - envoye.quand > 500 && (h.d !== voulu.d || h.f !== voulu.f);
    if ((change || derive) && maintenant - envoye.quand >= 50) {
      if (p.ordre([D.O_PILOTER, voulu.d, voulu.f])) { envoye.d = voulu.d; envoye.f = voulu.f; envoye.quand = maintenant; }
    }
    if (voulu.ti !== envoye.ti || (maintenant - envoye.quandTir > 500 && h.ti !== voulu.ti)) {
      if (p.ordre([D.O_TIRER, voulu.ti])) { envoye.ti = voulu.ti; envoye.quandTir = maintenant; }
    }
  }
  function oublierOrdres() { envoye = { d: -1, f: -1, ti: -1, quand: 0, quandTir: 0 }; }
  function lacherTout() {
    joy.id = null; touches = {}; tirBouton = false; tirClavier = false;
    montrer('manette', false);
    $('bTir').classList.remove('appui');
    var p = partie();
    if (M && p && p.etat && !M.spectateur) { p.ordre([D.O_PILOTER, 0, 0]); p.ordre([D.O_TIRER, 0]); }
    oublierOrdres();
  }
  function bonus() {
    var p = partie();
    if (!M || !p || !p.etat || M.spectateur) return;
    var h = p.etat.h[M.camp];
    if (h && h.bn > 0) p.ordre([D.O_BONUS]);
  }

  // Manette : un doigt posé sur la moitié gauche de l'écran (pas sur un bouton).
  cv.addEventListener('pointerdown', function (e) {
    if (RR.ecran !== 'jeu' || !M) return;
    RR.demarrerSon();
    if (joy.id === null && e.clientX < vw * 0.6) {
      joy.id = e.pointerId; joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY;
      var m = $('manette'); m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px';
      m.firstElementChild.style.transform = 'translate(0px,0px)';
      montrer(m, true);
      if (!joyUtilise) { joyUtilise = true; montrer('aideManette', false); }
      try { cv.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
    } else if (e.clientX >= vw * 0.6) {
      // Toucher à droite (hors boutons) : tir tenu, comme le bouton.
      tirBouton = true; M.tirDoigt = e.pointerId;
    }
    e.preventDefault();
  });
  cv.addEventListener('pointermove', function (e) {
    if (e.pointerId !== joy.id) return;
    var dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, n = Math.hypot(dx, dy);
    // La manette suit le doigt s'il va trop loin.
    if (n > R_JOY * 1.25) { joy.ox += dx * (1 - R_JOY * 1.25 / n); joy.oy += dy * (1 - R_JOY * 1.25 / n); var m = $('manette'); m.style.left = joy.ox + 'px'; m.style.top = joy.oy + 'px'; }
    joy.x = e.clientX; joy.y = e.clientY;
    var kx = joy.x - joy.ox, ky = joy.y - joy.oy, kn = Math.hypot(kx, ky), lim = Math.min(1, R_JOY / (kn || 1));
    $('manette').firstElementChild.style.transform = 'translate(' + (kx * lim).toFixed(1) + 'px,' + (ky * lim).toFixed(1) + 'px)';
  });
  function finDoigt(e) {
    if (e.pointerId === joy.id) { joy.id = null; montrer('manette', false); }
    if (M && e.pointerId === M.tirDoigt) { tirBouton = false; M.tirDoigt = null; }
  }
  cv.addEventListener('pointerup', finDoigt);
  cv.addEventListener('pointercancel', finDoigt);
  var bTir = $('bTir');
  bTir.addEventListener('pointerdown', function (e) { RR.demarrerSon(); tirBouton = true; bTir.classList.add('appui'); try { bTir.setPointerCapture(e.pointerId); } catch (er) { /* rien */ } e.preventDefault(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { bTir.addEventListener(n, function () { tirBouton = false; bTir.classList.remove('appui'); }); });
  bTir.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  $('bBonus').addEventListener('pointerdown', function (e) { RR.demarrerSon(); bonus(); e.preventDefault(); });
  $('b-pause').addEventListener('click', function () { RR.jouerSon('clic'); if (RR.menus) RR.menus.pause(); });

  var CLES = { ArrowUp: 'h', KeyW: 'h', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'g', KeyA: 'g', ArrowRight: 'd', KeyD: 'd' };
  window.addEventListener('keydown', function (e) {
    if (RR.surTouche && RR.surTouche(e)) { e.preventDefault(); return; }
    if (RR.ecran !== 'jeu' || !M) return;
    RR.demarrerSon();
    if (CLES[e.code]) { touches[CLES[e.code]] = true; e.preventDefault(); }
    else if (e.code === 'Space') { tirClavier = true; e.preventDefault(); }
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE' || e.code === 'Enter') { if (!e.repeat) bonus(); e.preventDefault(); }
    else if (e.code === 'Escape' || e.code === 'KeyP') { if (RR.menus) RR.menus.pause(); e.preventDefault(); }
  });
  window.addEventListener('keyup', function (e) {
    if (CLES[e.code]) touches[CLES[e.code]] = false;
    else if (e.code === 'Space') tirClavier = false;
  });
  window.addEventListener('blur', lacherTout);
  document.addEventListener('visibilitychange', function () { if (document.hidden) lacherTout(); });

  // ------------------------------------------------------------------------------------------------
  // Entrer dans une partie, la quitter
  // ------------------------------------------------------------------------------------------------
  function entrer(info) {
    var p = partie();
    M = {
      info: info, camp: p.camp, vu: p.etat ? p.etat.tk : 0, dernierId: 0, proj: {}, fumee: 0, manche: -1, finManche: -1,
      ctlDepart: p.etat ? p.etat.ctl.slice() : [], spectateur: false, intro: -1, annonce: 0, hud: 0, tirDoigt: null,
      sons: !window.JEL_APERCU, messages: true,
    };
    if (p.etat) { var e = p.etat; for (var i = 0; i < e.p.length; i++) M.dernierId = Math.max(M.dernierId, e.p[i].i); }
    if (window.JEL_APERCU && p.etat) M.vu = p.etat.tk - 14;
    flashs = {}; apparitions = {}; secousse = 0; flashEcran = 0;
    RR.effets.vider();
    oublierOrdres(); lacherTout();
    vider($('fil'));
    montrer('finManche', false); montrer('annonce', false); montrer('mort', false);
    var tactile = false;
    try { tactile = window.matchMedia('(pointer: coarse)').matches; } catch (er) { /* clavier */ }
    montrer('aideManette', tactile && !joyUtilise && !window.JEL_APERCU);
    montrer('hVies', false);
    if (p.etat) { var ar = RR.arene.batir(p.etat.ar[p.etat.m]); placerCamera(true); RR.arene.batir(p.etat.ar[(p.etat.m + 1) % p.etat.ar.length]); void ar; }
    RR.aller('jeu');
    RR.musique('jeu');
  }
  function quitter() {
    lacherTout();
    M = null;
    RR.effets.vider();
    montrer('reseau', false);
  }
  // Nouvel état (instantané, reprise) : on relit à partir du tick courant.
  function recaler() {
    var p = partie();
    if (!M || !p || !p.etat) return;
    M.vu = p.etat.tk; M.camp = p.camp; M.proj = {};
    oublierOrdres();
  }

  // ------------------------------------------------------------------------------------------------
  // Caméra
  // ------------------------------------------------------------------------------------------------
  function cibleCamera(e, prec, alpha, camp) {
    var h = camp >= 0 ? e.h[camp] : null;
    if (h && h.ok && !h.mt) {
      var pos = RR.rendu.posHelico(e, prec, alpha, camp);
      return [pos[0] + h.fa * 70 + h.vx / F * 6, pos[1] + h.vy / F * 4];
    }
    if (h && h.ok && h.mt && M && M.dernierePos) return M.dernierePos;
    // Spectateur : le premier du classement encore en vol (survie : un pilote de l'équipe).
    var best = -1, n = e.sv ? e.nc : e.n;
    for (var c = 0; c < n; c++) if (e.h[c].ok && !e.h[c].mt && (best < 0 || e.h[c].P > e.h[best].P)) best = c;
    if (best >= 0) return RR.rendu.posHelico(e, prec, alpha, best);
    var A = O.arene(e.ar[e.m]);
    return [A.W / 2, A.H / 2];
  }
  function bornerCamera(A) {
    var demiW = vw / 2 / cam.z, demiH = vh / 2 / cam.z;
    cam.x = A.W > demiW * 2 ? Math.max(demiW, Math.min(A.W - demiW, cam.x)) : A.W / 2;
    var minY = demiH - hautHud / cam.z, maxY = A.H - demiH;
    cam.y = maxY > minY ? Math.max(minY, Math.min(maxY, cam.y)) : (minY + maxY) / 2;
  }
  function placerCamera(net) {
    var p = partie();
    if (!p || !p.etat) return;
    var e = p.etat, c = cibleCamera(e, p.prec, 1, M ? M.camp : -1);
    if (net) { cam.x = c[0]; cam.y = c[1]; }
    bornerCamera(O.arene(e.ar[e.m]));
  }

  // ------------------------------------------------------------------------------------------------
  // Événements de la simulation : sons, effets, messages
  // ------------------------------------------------------------------------------------------------
  function posDe(e, c) { var h = e.h[c]; return h ? [h.x / F, h.y / F] : [0, 0]; }
  function visible(x, y) { var m = 120; return Math.abs(x - cam.x) < vw / 2 / cam.z + m && Math.abs(y - cam.y) < vh / 2 / cam.z + m; }
  function nom(c, e) { return M && c === M.camp ? T('toi') : RR.nomDe(c, RR.sorte(e, c)); }
  var ICONE_CAUSE = ['cible', 'roquette', 'mine', 'roche', 'glacon', 'eclair', 'feu'];
  function filAbattu(e, c, src, cause) {
    var z = $('fil'), d = creer('div', M && (c === M.camp || src === M.camp) ? 'moi' : '');
    if (src >= 0) { d.appendChild(RR.pastille(src, 14, RR.sorte(e, src))); d.appendChild(creer('span', '', nom(src, e))); }
    var ic = creer('span', 'ico'); ic.style.width = ic.style.height = '16px';
    ic.innerHTML = RR.icone(ICONE_CAUSE[cause] || 'cible');
    d.appendChild(ic);
    d.appendChild(RR.pastille(c, 14, RR.sorte(e, c))); d.appendChild(creer('span', '', nom(c, e)));
    z.insertBefore(d, z.firstChild);
    while (z.children.length > 4) z.removeChild(z.lastChild);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 5000);
  }
  function annonce(texte, sous, ms) {
    var a = $('annonce');
    vider(a);
    a.appendChild(document.createTextNode(texte));
    if (sous) a.appendChild(creer('small', '', sous));
    montrer(a, true);
    a.style.animation = 'none'; void a.offsetWidth; a.style.animation = '';
    clearTimeout(M && M.minAnnonce);
    if (M) M.minAnnonce = setTimeout(function () { montrer('annonce', false); }, ms || 1400);
  }

  // o : { sons, messages } (la vitrine des menus n'a ni sons ni messages)
  function lireEvenements(e, o) {
    var moi = o.camp, A = O.arene(e.ar[e.m]), env = A.env;
    if (o.vu > e.tk) o.vu = e.tk;
    if (e.tk - o.vu > 24) o.vu = e.tk - 2;                 // grand retard (page cachée) : on saute
    for (var i = 0; i < e.ev.length; i++) {
      var ev = e.ev[i], ty = ev[1], a = ev[2], b = ev[3], c = ev[4], p, x, y;
      if (ev[0] <= o.vu) continue;
      switch (ty) {
        case EV.ABATTU:
          p = posDe(e, a);
          RR.effets.explosion(p[0], p[1], e.h[a].ta ? 1.8 : 1.1, RR.couleur(a, RR.sorte(e, a)));
          if (o.sons && visible(p[0], p[1])) RR.jouerSon('explosion');
          if (o.messages) {
            filAbattu(e, a, b, c);
            if (a === moi) {
              secousse = 16; RR.vibrer(220);
              if (M) M.dernierePos = p;
              annonce(T('hud.abattu'), b >= 0 && b !== a ? T('hud.abattuPar', { n: nom(b, e) }) : '', 1600);
            } else if (b === moi && b >= 0) {
              RR.jouerSon('abattu');
              annonce(e.h[a].ta ? T('hud.chefAbattu') : T('hud.unDePlus'), '', 1100);
              if (!window.JEL_APERCU) RR.P.stats.abattus++;
            }
          }
          break;
        case EV.TOUCHE:
          flashs[a] = 1;
          p = posDe(e, a);
          RR.effets.etincelles(p[0], p[1], 6, '#fff0b0');
          if (o.sons) {
            if (a === moi) { secousse = Math.max(secousse, 5); RR.vibrer(35); RR.jouerSon('aie'); }
            else if (b === moi) RR.jouerSon('touche');
          }
          break;
        case EV.ROCHE:
          RR.effets.poussiere(b, c, env === 0 ? 'rgba(220,240,255,' : env === 1 ? 'rgba(190,180,170,' : 'rgba(120,80,70,');
          if (o.sons && a === moi) { secousse = Math.max(secousse, 6); RR.vibrer(40); RR.jouerSon('choc'); }
          break;
        case EV.BONUS:
          p = posDe(e, a);
          RR.effets.onde(p[0], p[1], 14, 'rgba(255,230,120,');
          RR.effets.etincelles(p[0], p[1], 10, '#ffe27a');
          if (o.messages && a === moi) { RR.jouerSon('bonus'); RR.toast(T('bonus.' + b), 'or', 2200); }
          break;
        case EV.CAISSE:
          apparitions[a] = tTotal;
          if (A.caisses[a] && o.sons && visible(A.caisses[a][0], A.caisses[a][1])) RR.jouerSon('caisse');
          break;
        case EV.EXPLOSION:
          RR.effets.explosion(a, b, Math.max(0.5, c / 60));
          if (o.sons && visible(a, b)) RR.jouerSon('boum');
          break;
        case EV.TIR:
          if (o.sons && b === 1) { p = posDe(e, a); if (visible(p[0], p[1])) RR.jouerSon('roquette'); }
          break;
        case EV.STAL_CHUTE:
          if (o.sons && A.stal[a] && visible(A.stal[a][0], A.stal[a][1])) RR.jouerSon(b ? 'craque' : 'chute');
          break;
        case EV.STAL_BRIS:
          RR.effets.eclats(b, c);
          if (o.sons && visible(b, c)) RR.jouerSon('glace');
          break;
        case EV.ECLAIR_ALERTE:
          if (o.sons && visible(a, cam.y)) RR.jouerSon('grondement');
          break;
        case EV.ECLAIR:
          if (o.messages && visible(a, cam.y)) { flashEcran = 1; if (o.sons) { RR.jouerSon('tonnerre'); secousse = Math.max(secousse, 7); } }
          break;
        case EV.RAFALE_ALERTE:
          if (o.messages) { RR.jouerSon('vent'); RR.toast(T(a > 0 ? 'hud.ventDroite' : 'hud.ventGauche'), '', 1800); }
          break;
        case EV.RAFALE:
          if (o.sons) RR.jouerSon('rafale');
          break;
        case EV.GEYSER_ALERTE:
          if (o.sons && A.events[a] && visible(A.events[a][0], A.events[a][1])) RR.jouerSon('bouillon');
          break;
        case EV.GEYSER:
          if (A.events[a]) { RR.effets.etincelles(A.events[a][0], A.events[a][1] - 10, 14, '#ffb02e', 0, -1); if (o.sons && visible(A.events[a][0], A.events[a][1])) RR.jouerSon('jet'); }
          break;
        case EV.MANCHE:
          RR.effets.vider(); apparitions = {};
          if (o.messages) { montrer('finManche', false); placerCamera(true); }
          break;
        case EV.GO:
          // Survie : la vague qui part au tick suivant s'annonce elle-même.
          if (o.messages) { if (!e.sv) annonce(T('hud.go'), '', 900); RR.jouerSon('go'); }
          break;
        case EV.VAGUE:
          if (o.messages) { annonce(T('hud.vague', { n: a }), c ? T('hud.vagueChef') : T('hud.vagueRobots', { n: b }), 1900); RR.jouerSon(c ? 'grondement' : 'bip'); }
          break;
        case EV.VAGUE_FIN:
          if (o.messages) { annonce(T('hud.vagueGagnee'), T('hud.vagueBonus'), 2000); RR.jouerSon('finManche'); }
          break;
        case EV.FIN_MANCHE:
          if (o.messages && e.M > 1) { RR.jouerSon(a === moi ? 'victoire' : 'finManche'); }
          break;
        case EV.REAPPARITION:
          p = posDe(e, a);
          RR.effets.onde(p[0], p[1], 10, 'rgba(255,244,220,');
          if (o.messages && a === moi) { RR.jouerSon('reapparition'); montrer('mort', false); placerCamera(false); }
          break;
        case EV.SURCHAUFFE:
          p = posDe(e, a);
          for (var k = 0; k < 6; k++) RR.effets.fumee(p[0] + 18 * e.h[a].fa, p[1] + 2, false);
          if (o.messages && a === moi) { RR.jouerSon('surchauffe'); RR.toast(T('hud.surchauffe'), 'rouge', 1800); }
          break;
        case EV.BALLON:
          RR.effets.confettis(a, b);
          if (o.sons) RR.jouerSon('pop');
          break;
        case EV.ANNEAU:
          RR.effets.onde(b, c, D.R_ANNEAU, 'rgba(255,220,100,');
          RR.effets.etincelles(b, c, 16, '#ffe27a');
          if (o.sons) RR.jouerSon('anneau', { n: a });
          break;
        case EV.MINE_POSEE:
          if (o.sons && a === moi) RR.jouerSon('mine');
          break;
        case EV.BOUCLIER:
          p = posDe(e, a);
          RR.effets.onde(p[0], p[1] - 2, 22, 'rgba(160,225,255,');
          if (o.sons && (a === moi || b === moi)) RR.jouerSon('bouclier');
          break;
      }
    }
    o.vu = e.tk;
  }

  // Nouveaux tirs (éclair au canon, son) et tirs disparus (étincelles sur la roche).
  function suivreTirs(e, o) {
    var vus = {}, i, p, moi = o.camp, son = 0;
    for (i = 0; i < e.p.length; i++) {
      p = e.p[i]; vus[p.i] = 1;
      if (p.i > o.dernierId) {
        if (p.t === D.P_BALLE) {
          RR.effets.etincelles(p.x / F, p.y / F, 2, '#fff4c0', p.vx, p.vy);
          if (o.sons && !son && (p.c === moi || visible(p.x / F, p.y / F))) { son = 1; RR.jouerSon(p.c === moi ? 'tir' : 'tirLoin'); }
        }
      }
      o.proj[p.i] = [p.x / F, p.y / F, p.t, p.vx, p.vy];
    }
    for (var cle in o.proj) {
      if (vus[cle]) continue;
      var q = o.proj[cle];
      if (q[2] === D.P_BALLE) RR.effets.etincelles(q[0] + q[3] / F, q[1] + q[4] / F, 3, '#ffd27a', -q[3], -q[4]);
      delete o.proj[cle];
    }
    for (i = 0; i < e.p.length; i++) o.dernierId = Math.max(o.dernierId, e.p[i].i);
  }
  // Fumée des hélicos abîmés, traînée des roquettes.
  function fumees(e, prec, alpha, dt, o) {
    o.fumee = (o.fumee || 0) + dt;
    if (o.fumee < 0.07) return;
    o.fumee = 0;
    for (var c = 0; c < e.n; c++) {
      var h = e.h[c];
      if (!h.ok || h.mt || h.pv / h.pvm > 0.38) continue;
      var pos = RR.rendu.posHelico(e, prec, alpha, c);
      RR.effets.fumee(pos[0] - 10 * h.fa, pos[1] - 4, true);
    }
    for (var i = 0; i < e.p.length; i++) if (e.p[i].t === D.P_ROQUETTE) RR.effets.flamme(e.p[i].x / F, e.p[i].y / F, -e.p[i].vx / F, -e.p[i].vy / F);
  }

  // ------------------------------------------------------------------------------------------------
  // Tableau de bord
  // ------------------------------------------------------------------------------------------------
  function place(e, c) { var r = 1, n = e.sv ? e.nc : e.n; for (var i = 0; i < n; i++) if (i !== c && e.h[i].P > e.h[c].P) r++; return r; }
  // Survie : robots ennemis encore à venir ou en vol pendant la vague.
  function ennemisRestants(e) {
    var n = e.sv.r + e.sv.ch;
    for (var c = e.nc; c < e.n; c++) if (e.h[c].ok) n++;
    return n;
  }
  // Survie : le tableau du haut (vague, robots restants ou vague suivante), le score de l'équipe, les hélicos.
  function hudSurvie(e, h, ht) {
    var sv = e.sv;
    ht.appendChild(document.createTextNode(T('hud.vague', { n: Math.max(1, sv.v) })));
    var pause = sv.t > 1 && e.ph === D.PH_JEU;
    ht.appendChild(creer('small', '', pause ? T('hud.suivante', { n: Math.ceil(sv.t / SEC) }) : T('hud.restants', { n: ennemisRestants(e) })));
    ht.classList.remove('presse');
    $('hScore').textContent = T('hud.survieScore', { k: sv.k, p: h.P });
    var hv = $('hVies'), cle = h.vs + '/' + D.SV_VIES_MAX;
    montrer(hv, true);
    if (hv.dataset.n !== cle) {
      hv.dataset.n = cle; vider(hv);
      for (var v = 0; v < D.SV_VIES_MAX; v++) { var sp = creer('span', v < h.vs ? '' : 'perdue'); sp.innerHTML = RR.icone('helico'); sp.style.color = RR.couleur(M.camp).c; hv.appendChild(sp); }
    }
  }
  // Place du joueur dans une mission « manche » : une égalité compte contre lui (comme la simulation).
  function placeMission(e) { var r = 1; for (var i = 1; i < e.n; i++) if (e.h[i].P >= e.h[0].P) r++; return r; }
  function texteTemps(e) {
    var s = e.ph === D.PH_JEU ? e.t / SEC : e.ph === D.PH_INTRO ? (e.mi ? D.MISSIONS[e.mi - 1].du : D.T_MANCHE / SEC) : 0;
    return RR.duree(s);
  }
  function majHud(e) {
    var moi = M.camp, h = e.h[moi], mi = e.mi ? D.MISSIONS[e.mi - 1] : null;
    var ht = $('hTemps');
    vider(ht);
    if (e.sv) hudSurvie(e, h, ht);
    else {
      ht.appendChild(document.createTextNode(texteTemps(e)));
      ht.appendChild(creer('small', '', mi ? T('hud.mission', { n: e.mi }) : T('hud.manche', { n: e.m + 1, max: e.M })));
      ht.classList.toggle('presse', e.ph === D.PH_JEU && e.t < 10 * SEC);
    }
    // Points et place (partie à plusieurs), objectif (mission)
    if (e.sv) { /* hudSurvie */ }
    else if (!mi) $('hScore').textContent = T('hud.score', { p: h.P, r: place(e, moi), n: e.n });
    else $('hScore').textContent = T('hud.abattusMission', { n: h.K });
    montrer('hScore', !mi || mi.rob.length > 0);
    montrer('hObjectif', !!mi);
    if (mi) {
      var ob = e.ob, txt = '';
      if (mi.ob === D.OB_ANNEAUX) txt = T('obj.anneaux', { n: ob.i, max: ob.l.length });
      else if (mi.ob === D.OB_BALLONS) txt = T('obj.ballons', { n: ob.n, max: mi.n });
      else if (mi.ob === D.OB_ABATTRE) txt = T('obj.abattre', { n: h.K, max: mi.n });
      else if (mi.ob === D.OB_SURVIE) txt = T('obj.survie', { t: RR.duree(e.t / SEC) });
      else if (mi.ob === D.OB_CHEF) txt = T('obj.chef', { n: Math.max(0, Math.round(e.h[1].pv * 100 / e.h[1].pvm)) });
      else if (mi.ob === D.OB_MANCHE) txt = T(mi.n === 1 ? 'obj.place1' : 'obj.placeN', { p: placeMission(e), n: mi.n });
      $('hObjectif').textContent = txt;
    }
    // Vie, chauffe, effets, vies (survie)
    var pv = $('hPv');
    pv.firstElementChild.style.width = Math.max(0, h.pv * 100 / h.pvm) + '%';
    pv.classList.toggle('bas', h.pv / h.pvm <= 0.38);
    var ch = $('hCh');
    ch.firstElementChild.style.width = (h.sc ? 100 : Math.min(100, h.ch)) + '%';
    ch.classList.toggle('sc', h.sc > 0);
    var ef = $('hEffets'), cle = (h.tt ? 'T' : '') + (h.sh ? 'S' : '') + (h.tu ? 'U' : '') + (h.tt && h.tt < 40 ? 't' : '') + (h.st && h.st < 40 ? 's' : '') + (h.tu && h.tu < 40 ? 'u' : '');
    if (ef.dataset.cle !== cle) {
      ef.dataset.cle = cle; vider(ef);
      [[h.tt, 'triple', h.tt < 40], [h.sh, 'bouclier', h.st < 40], [h.tu, 'turbo', h.tu < 40]].forEach(function (x) {
        if (!x[0]) return;
        var s = creer('span', x[2] ? 'fin' : ''); s.innerHTML = RR.icone(x[1]); ef.appendChild(s);
      });
    }
    if (h.vi > 0 && !e.sv) {
      var hv = $('hVies'), reste = Math.max(0, h.vi - h.Mo);
      montrer(hv, true);
      if (hv.dataset.n !== String(reste)) {
        hv.dataset.n = String(reste); vider(hv);
        for (var v = 0; v < h.vi; v++) { var sp = creer('span', v < reste ? '' : 'perdue'); sp.innerHTML = RR.icone('helico'); sp.style.color = RR.couleur(moi).c; hv.appendChild(sp); }
      }
    }
    // Bouton Bonus
    var bb = $('bBonus'), bon = h.bn > 0 && (h.bo === D.B_ROQUETTE || h.bo === D.B_MINE) ? h.bo : 0;
    bb.disabled = !bon;
    montrer(bb, !mi || !!mi.cx);
    if (bb.dataset.b !== String(bon)) { bb.dataset.b = String(bon); bb.firstElementChild.innerHTML = RR.icone(bon ? RR.ICONE_BONUS[bon] : 'roquette'); }
    bb.lastElementChild.textContent = bon ? String(h.bn) : '';
    // Abattu : retour dans n s
    var mort = $('mort');
    if (h.ok && h.mt > 0 && e.ph === D.PH_JEU) { montrer(mort, true); mort.textContent = T('hud.retour', { n: Math.ceil(h.mt / SEC) }); }
    else if (e.sv && !h.ok && e.ph === D.PH_JEU) { montrer(mort, true); mort.textContent = T('hud.horsJeu'); }
    else montrer(mort, false);
    // Décompte et fin de manche
    if (e.ph === D.PH_INTRO) {
      var n = Math.ceil(e.t / SEC);
      if (M.intro !== n) {
        M.intro = n;
        var arene = T('arene.' + D.CARTES[e.ar[e.m]]);
        var sous = mi ? T('obj.court.' + mi.ob + (mi.ob === D.OB_MANCHE && mi.n > 1 ? 'n' : ''), { n: mi.n }) : e.sv ? T('hud.survieArene', { a: arene }) : T('hud.mancheArene', { n: e.m + 1, max: e.M, a: arene });
        annonce(String(n), sous, 1100);
        RR.jouerSon('bip');
      }
    } else M.intro = -1;
    // Survie : une autre arène toutes les 3 vagues (pas de tableau de manche).
    if (e.sv && e.ph === D.PH_ENTRE && M.finManche !== e.m) { M.finManche = e.m; annonce(T('hud.vagueGagnee'), T('hud.cap', { a: T('arene.' + D.CARTES[e.ar[e.m + 1]]) }), 2600); }
    else if (e.ph === D.PH_ENTRE && M.finManche !== e.m) { M.finManche = e.m; tableauManche(e); }
    if (e.ph !== D.PH_ENTRE && M.finManche >= 0 && e.ph !== D.PH_FIN) { M.finManche = -1; montrer('finManche', false); }
  }
  function tableauManche(e) {
    var z = $('finManche'), l = [], c;
    vider(z);
    for (c = 0; c < e.n; c++) l.push(c);
    l.sort(function (a, b) { var A = e.h[a], B = e.h[b]; return B.ki - A.ki || A.mo - B.mo || B.dg - A.dg || a - b; });
    var g0 = e.rm[e.rm.length - 1];
    z.appendChild(creer('h3', '', T('manche.fin', { n: e.m + 1 })));
    z.appendChild(creer('p', '', g0 >= 0 ? (g0 === M.camp ? T('manche.toiGagnes', { n: D.BONUS_MANCHE }) : T('manche.gagne', { n: nom(g0, e), p: D.BONUS_MANCHE })) : T('manche.egalite')));
    var tb = creer('table'), tr = creer('tr');
    ['', T('manche.pilote'), T('manche.abattus'), T('manche.chutes'), T('manche.points')].forEach(function (x) { tr.appendChild(creer('th', '', x)); });
    tb.appendChild(tr);
    l.forEach(function (c2, r) {
      var ligne = creer('tr', c2 === M.camp ? 'moi' : ''), td = creer('td');
      ligne.appendChild(creer('td', '', String(r + 1)));
      td.appendChild(RR.etiquette(c2, 16, RR.sorte(e, c2))); if (c2 === M.camp) td.lastChild.lastChild.textContent = T('toi');
      ligne.appendChild(td);
      ligne.appendChild(creer('td', '', String(e.h[c2].ki)));
      ligne.appendChild(creer('td', '', String(e.h[c2].mo)));
      ligne.appendChild(creer('td', '', String(e.h[c2].P)));
      tb.appendChild(ligne);
    });
    z.appendChild(tb);
    montrer(z, true);
    montrer('annonce', false);
  }

  // Radar : silhouette de l'arène, hélicos, caisses, objectifs.
  function radar(e, positions) {
    var rc = $('radar'), gr = rc.getContext('2d'), ar = RR.arene.batir(e.ar[e.m]), A = ar.A;
    var w = rc.width, h = rc.height, ech = Math.min(w / A.W, h / A.H), ox = (w - A.W * ech) / 2, oy = (h - A.H * ech) / 2;
    gr.clearRect(0, 0, w, h);
    gr.drawImage(ar.mini, ox, oy, A.W * ech, A.H * ech);
    // Cadre de la vue
    gr.strokeStyle = 'rgba(255,255,255,.35)'; gr.lineWidth = 1.5;
    gr.strokeRect(ox + (cam.x - vw / 2 / cam.z) * ech, oy + (cam.y - vh / 2 / cam.z) * ech, vw / cam.z * ech, vh / cam.z * ech);
    var i;
    gr.fillStyle = '#ffd23f';
    for (i = 0; i < e.cx.length; i++) { var pc = A.caisses[e.cx[i].s]; if (pc) gr.fillRect(ox + pc[0] * ech - 3, oy + pc[1] * ech - 3, 6, 6); }
    var ob = e.ob;
    if (ob && ob.t === D.OB_ANNEAUX && ob.i < ob.l.length) { gr.beginPath(); gr.arc(ox + ob.l[ob.i][0] * ech, oy + ob.l[ob.i][1] * ech, 5, 0, TAU); gr.strokeStyle = '#ffc93c'; gr.lineWidth = 2.5; gr.stroke(); }
    if (ob && ob.t === D.OB_BALLONS) { gr.fillStyle = '#ff7ac8'; for (i = 0; i < ob.l.length; i++) { gr.beginPath(); gr.arc(ox + ob.l[i][0] * ech, oy + ob.l[i][1] * ech, 3.5, 0, TAU); gr.fill(); } }
    for (var c = 0; c < e.n; c++) {
      var p = positions[c];
      if (!p) continue;
      var moi = c === M.camp, r = moi ? 6 : e.h[c].ta ? 7 : 4.5;
      gr.beginPath(); gr.arc(ox + p[0] * ech, oy + p[1] * ech, r, 0, TAU);
      gr.fillStyle = RR.couleur(c, RR.sorte(e, c)).c; gr.fill();
      gr.lineWidth = moi ? 2.5 : 1.5; gr.strokeStyle = moi ? '#ffffff' : '#0b1220'; gr.stroke();
    }
  }

  // Flèches au bord de l'écran : objectif de mission (anneau, ballon, chef) et adversaire le plus proche.
  function fleches(e, positions) {
    var moi = M.camp, h = e.h[moi], cibles = [];
    if (!h || !h.ok || h.mt) return;
    var mx = h.x / F, my = h.y / F, ob = e.ob, i;
    if (ob && ob.t === D.OB_ANNEAUX && ob.i < ob.l.length) cibles.push([ob.l[ob.i][0], ob.l[ob.i][1], '#ffc93c', 1]);
    if (ob && ob.t === D.OB_BALLONS && ob.l.length) {
      var b = 0, bd = Infinity;
      for (i = 0; i < ob.l.length; i++) { var d = Math.hypot(ob.l[i][0] - mx, ob.l[i][1] - my); if (d < bd) { bd = d; b = i; } }
      cibles.push([ob.l[b][0], ob.l[b][1], '#ff7ac8', 1]);
    }
    var proche = -1, pd = Infinity;
    for (var c = 0; c < e.n; c++) {
      if (c === moi || !positions[c] || !O.ennemis(e, moi, c)) continue;
      if (e.h[c].ta) { cibles.push([positions[c][0], positions[c][1], '#ff4d4d', 1.3]); continue; }
      var dd = Math.hypot(positions[c][0] - mx, positions[c][1] - my);
      if (dd < pd) { pd = dd; proche = c; }
    }
    if (proche >= 0 && !(ob && (ob.t === D.OB_ANNEAUX || ob.t === D.OB_BALLONS))) cibles.push([positions[proche][0], positions[proche][1], RR.couleur(proche, RR.sorte(e, proche)).c, 0.8]);
    cibles.forEach(function (q) {
      var sx = (q[0] - cam.x) * cam.z + vw / 2, sy = (q[1] - cam.y) * cam.z + vh / 2, m = 30;
      if (sx > m && sx < vw - m && sy > m && sy < vh - m) return;
      var cx = vw / 2, cy = vh / 2, dx = sx - cx, dy = sy - cy, k = Math.min((vw / 2 - m) / Math.abs(dx || 1), (vh / 2 - m) / Math.abs(dy || 1));
      var x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx), s = 11 * q[3];
      g.save(); g.translate(x, y); g.rotate(a);
      g.beginPath(); g.moveTo(s * 1.4, 0); g.lineTo(-s, -s); g.lineTo(-s * 0.4, 0); g.lineTo(-s, s); g.closePath();
      g.fillStyle = q[2]; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#0b1220'; g.stroke();
      g.restore();
    });
  }

  // ------------------------------------------------------------------------------------------------
  // Vitrine : une vraie partie entre robots derrière les menus
  // ------------------------------------------------------------------------------------------------
  var vitrine = null;
  function nouvelleVitrine() {
    var graine = RR.graineNeuve(), cfg = TR.configMode(SIM, { mode: 'melee', niveau: 2 }, 1, graine);
    cfg.ctl = cfg.ctl.map(function () { return 3; });      // robots « difficile » : la vitrine montre de beaux combats
    var s = new TR.Simulation(SIM, graine, cfg);
    // On saute l'annonce de départ : la vitrine commence en pleine manche.
    for (var k = 0; k < 120; k++) s.avancer([]);
    vitrine = { s: s, acc: 0, o: { camp: -1, vu: s.etat.tk, dernierId: 0, proj: {}, sons: false, messages: false }, suivi: 0, tSuivi: 0, cam: { x: 1100, y: 700, z: 1 }, debut: tTotal };
  }
  function imageVitrine(dt) {
    if (!vitrine || vitrine.s.etat.ph === D.PH_FIN || vitrine.s.etat.ph === D.PH_ENTRE || tTotal - vitrine.debut > 80) nouvelleVitrine();
    var V = vitrine, s = V.s;
    V.acc += Math.min(dt, 0.25) * 1000;
    var avant = s.etat.k;
    while (V.acc >= 50) { s.avancer([]); V.acc -= 50; }
    var e = s.etat;
    if (e.k !== avant) { lireEvenements(e, V.o); suivreTirs(e, V.o); }
    // La caméra suit un hélico, puis un autre toutes les 9 s.
    if (tTotal - V.tSuivi > 9 || !e.h[V.suivi].ok || e.h[V.suivi].mt) {
      V.tSuivi = tTotal;
      var l = [];
      for (var c = 0; c < e.n; c++) if (e.h[c].ok && !e.h[c].mt) l.push(c);
      if (l.length) V.suivi = l[Math.floor(Math.random() * l.length)];
    }
    var alpha = Math.min(1, V.acc / 50), pos = RR.rendu.posHelico(e, s.prec, alpha, V.suivi), h = e.h[V.suivi];
    var z = cam.z * 0.9, A = O.arene(e.ar[e.m]);
    V.cam.z = z;
    V.cam.x += (pos[0] + h.fa * 80 - V.cam.x) * Math.min(1, dt * 2);
    V.cam.y += (pos[1] - V.cam.y) * Math.min(1, dt * 2);
    var dW = vw / 2 / z, dH = vh / 2 / z;
    V.cam.x = A.W > dW * 2 ? Math.max(dW, Math.min(A.W - dW, V.cam.x)) : A.W / 2;
    V.cam.y = A.H > dH * 2 ? Math.max(dH, Math.min(A.H - dH, V.cam.y)) : A.H / 2;
    fumees(e, s.prec, alpha, dt, V.o);
    RR.rendu.scene(g, vw, vh, { etat: e, prec: s.prec, alpha: alpha, camp: -1, cam: V.cam, t: tTotal, flash: {} });
  }

  // ------------------------------------------------------------------------------------------------
  // Boucle d'image
  // ------------------------------------------------------------------------------------------------
  function image(maintenant) {
    requestAnimationFrame(image);
    var dt = tDernier ? Math.min(0.1, (maintenant - tDernier) / 1000) : 0.016;
    tDernier = maintenant; tTotal += dt;
    ajuster();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    RR.effets.avancer(dt);
    var p = partie();
    if (!M || !p || !p.etat) {
      if (document.body.classList.contains('affiche')) return;
      try { imageVitrine(dt); } catch (er) { g.fillStyle = '#0f1a2e'; g.fillRect(0, 0, vw, vh); }
      return;
    }
    var e = p.etat, alpha = p.alpha();
    if (M.camp !== p.camp) M.camp = p.camp;
    envoyerOrdres(maintenant);
    if (M.tkVu !== e.k) { M.tkVu = e.k; lireEvenements(e, M); suivreTirs(e, M); }
    fumees(e, p.prec, alpha, dt, M);
    // Caméra
    var c = cibleCamera(e, p.prec, alpha, M.camp), A = O.arene(e.ar[e.m]);
    var h = e.h[M.camp];
    if (h && h.ok && !h.mt) M.dernierePos = RR.rendu.posHelico(e, p.prec, alpha, M.camp);
    var lisse = Math.min(1, dt * 7);
    cam.x += (c[0] - cam.x) * lisse; cam.y += (c[1] - cam.y) * lisse;
    bornerCamera(A);
    secousse *= Math.pow(0.02, dt);
    var sec = secousse > 0.3 ? [(Math.random() - 0.5) * secousse, (Math.random() - 0.5) * secousse] : null;
    for (var k in flashs) { flashs[k] -= dt * 6; if (flashs[k] <= 0) delete flashs[k]; }
    var r = RR.rendu.scene(g, vw, vh, {
      etat: e, prec: p.prec, alpha: alpha, camp: M.camp, cam: cam, t: tTotal, flash: flashs, secousse: sec,
      apparition: function (s) { return apparitions[s] === undefined ? 1 : Math.min(1, (tTotal - apparitions[s]) / 0.35); },
    });
    if (flashEcran > 0) { g.fillStyle = 'rgba(235,240,255,' + (flashEcran * 0.5).toFixed(3) + ')'; g.fillRect(0, 0, vw, vh); flashEcran -= dt * 4; }
    if (e.ph === D.PH_JEU) fleches(e, r.positions);
    radar(e, r.positions);
    if (maintenant - M.hud > 90) { M.hud = maintenant; majHud(e); }
  }

  RR.jeu = {
    entrer: entrer, quitter: quitter, recaler: recaler, lacherTout: lacherTout,
    get M() { return M; },
    demarrer: function () { ajuster(); requestAnimationFrame(image); },
    forcer: function () { if (M) { M.hud = 0; placerCamera(true); } },
  };
})();
