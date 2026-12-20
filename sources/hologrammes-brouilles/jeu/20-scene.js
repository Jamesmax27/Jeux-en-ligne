/*
 * 20-scene (Hologrammes Brouillés) : la scène, dessinée à plat sur la toile #scene (dessin 2D, pas de 3D :
 * un puzzle se lit mieux de face, et la toile marche même sans carte graphique).
 *
 * Une salle noire : sol quadrillé qui fuit vers l'horizon, poussière lumineuse qui flotte, un projecteur
 * sous la plaque de verre où l'hologramme du joueur apparaît en morceaux. Le modèle miniature est dans un
 * coin ; le panneau « avancée » (HTML, #avancee) montre la grille de chaque équipe en petit, sa barre et le
 * nom des joueurs (pseudos de F.noms), pour voir d'un coup d'œil qui est en avance.
 *
 * Morceaux : chacun garde sa position, son angle et son échelle à l'écran et glisse vers sa case ; un quart
 * de tour se fait toujours dans le sens des aiguilles d'une montre (comme dans la simulation). Les coups du
 * joueur sont montrés tout de suite (S.attente), avant que la simulation les ait joués : la vue est l'état de
 * la simulation, plus les coups envoyés pas encore revenus (1,5 s au plus).
 *
 * Repère : pixels de la fenêtre (CSS). La toile suit la densité de l'écran (2 au plus, 1 sur appareil lent).
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, TR = F.TR, SIM = F.SIM, H = F.holo, PI = Math.PI;
  var CM = O.CASES_MAX;
  var S = F.scene = {};
  var R = S.R = { cv: null, c: null, pr: 1, l: 0, h: 0, lent: 0, qualite: 2, image: 0 };
  var rgba = H.rgba;

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function maintenant() { return performance.now() / 1000; }

  // --- Toile ------------------------------------------------------------------------------------------
  var tex = { cv: null, c: null, ts: 0, ho: -1, t: -1 };          // texture de l'hologramme en cours
  S.init = function () {
    var cv = document.getElementById('scene');
    var c = null;
    try { c = cv.getContext('2d', { alpha: false }); } catch (e) { c = null; }
    if (!c) return false;
    R.cv = cv; R.c = c;
    var tactile = false;
    try { tactile = window.matchMedia && window.matchMedia('(pointer: coarse)').matches; } catch (e) { tactile = false; }
    R.qualite = tactile ? 1 : 2;
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    tex.cv = document.createElement('canvas'); tex.c = tex.cv.getContext('2d');
    S.taille();
    // Molette de la souris sur un morceau : un quart de tour.
    var zone = document.getElementById('zoneJeu');
    if (zone) zone.addEventListener('wheel', function (ev) {
      if (F.regles && F.regles.roue && F.regles.roue(ev.clientX, ev.clientY)) ev.preventDefault();
    }, { passive: false });
    return true;
  };
  S.taille = function () {
    if (!R.cv) return;
    var l = window.innerWidth || 360, h = window.innerHeight || 640;
    if (R.l === l && R.h === h && R.prFait === R.pr) return;
    R.l = l; R.h = h; R.prFait = R.pr;
    R.cv.width = Math.round(l * R.pr); R.cv.height = Math.round(h * R.pr);
    salle.cle = ''; dispo.cle = '';
    if (S.modeAffiche) dessinerAffiche();
  };
  // Appareil lent : texture plus petite et animée une image sur deux, puis toile moins fine.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    R.lent = 0;
    if (R.qualite > 0) { R.qualite--; tex.ts = 0; }
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); S.taille(); }
  };
  S.rendre = function () { /* la toile 2D est déjà à jour */ };

  // Texture de l'hologramme : 384 pixels (256 en qualité basse), repeinte à chaque image (une sur deux sur
  // un appareil lent) : l'hologramme vit (scintillement, battement d'ailes, flamme…).
  function texture(ho, t) {
    // Taille de la texture selon la grille affichée (R.besoin, en pixels de l'écran), par paliers de 128.
    var bes = Math.ceil((R.besoin || 384) / 128) * 128;
    var ts = R.qualite >= 2 ? Math.max(384, Math.min(768, bes)) : Math.max(256, Math.min(384, bes));
    if (tex.ts !== ts) { tex.ts = ts; tex.cv.width = tex.cv.height = ts; tex.ho = -1; }
    if (tex.ho === ho && (R.qualite < 2 && (R.image & 1)) && tex.t >= 0) return tex.cv;
    if (tex.ho === ho && tex.t === t) return tex.cv;
    tex.c.setTransform(1, 0, 0, 1, 0, 0);
    H.peindre(tex.c, ho, ts, t);
    tex.ho = ho; tex.t = t;
    return tex.cv;
  }
  S.texture = texture;

  // --- La salle (fond fixe, repeint quand la fenêtre ou la disposition change) -----------------------------
  var salle = { cv: null, cle: '' };
  function peindreSalle(g) {
    var l = R.l, h = R.h, cle = l + 'x' + h + ':' + R.pr + ':' + (g ? Math.round(g.x) + ',' + Math.round(g.y) + ',' + Math.round(g.s) : '-');
    if (salle.cle === cle) return salle.cv;
    salle.cle = cle;
    if (!salle.cv) salle.cv = document.createElement('canvas');
    var cv = salle.cv; cv.width = Math.round(l * R.pr); cv.height = Math.round(h * R.pr);
    var c = cv.getContext('2d');
    c.setTransform(R.pr, 0, 0, R.pr, 0, 0);
    var hz = h * 0.6;
    var f = c.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, '#0a0722'); f.addColorStop(0.58, '#130c34'); f.addColorStop(0.62, '#0b0824'); f.addColorStop(1, '#040310');
    c.fillStyle = f; c.fillRect(0, 0, l, h);
    // Lueurs du fond : violette à gauche, bleu-vert à droite (la salle n'est pas symétrique).
    var lg = c.createRadialGradient(l * 0.18, h * 0.32, 0, l * 0.18, h * 0.32, Math.max(l, h) * 0.55);
    lg.addColorStop(0, 'rgba(120,60,255,0.28)'); lg.addColorStop(1, 'rgba(120,60,255,0)');
    c.fillStyle = lg; c.fillRect(0, 0, l, h);
    lg = c.createRadialGradient(l * 0.86, h * 0.5, 0, l * 0.86, h * 0.5, Math.max(l, h) * 0.5);
    lg.addColorStop(0, 'rgba(40,220,255,0.2)'); lg.addColorStop(1, 'rgba(40,220,255,0)');
    c.fillStyle = lg; c.fillRect(0, 0, l, h);
    // Murs : panneaux verticaux à peine visibles.
    c.strokeStyle = 'rgba(140,200,255,0.06)'; c.lineWidth = 1;
    for (var x = 30; x < l; x += 74) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, hz); c.stroke(); }
    c.strokeStyle = 'rgba(140,220,255,0.25)';
    c.beginPath(); c.moveTo(0, hz); c.lineTo(l, hz); c.stroke();
    // Sol quadrillé qui fuit vers l'horizon.
    var fx = l * 0.5, i;
    for (i = -14; i <= 14; i++) {
      var bx = fx + i * l * 0.16;
      var gr = c.createLinearGradient(0, hz, 0, h);
      gr.addColorStop(0, 'rgba(90,230,255,0)'); gr.addColorStop(1, 'rgba(90,230,255,0.28)');
      c.strokeStyle = gr; c.beginPath(); c.moveTo(fx + i * l * 0.02, hz); c.lineTo(bx, h); c.stroke();
    }
    for (i = 1; i < 12; i++) {
      var y = hz + (h - hz) * Math.pow(i / 11, 1.8);
      c.strokeStyle = 'rgba(170,110,255,' + (0.05 + 0.2 * i / 11) + ')';
      c.beginPath(); c.moveTo(0, y); c.lineTo(l, y); c.stroke();
    }
    // Projecteur sous la plaque, et son cône de lumière.
    if (g) {
      var px = g.x + g.s / 2, py = Math.min(h - 8, g.y + g.s + g.s * 0.08);
      var cone = c.createLinearGradient(0, g.y, 0, py);
      cone.addColorStop(0, 'rgba(110,220,255,0)'); cone.addColorStop(1, 'rgba(110,220,255,0.16)');
      c.fillStyle = cone;
      c.beginPath(); c.moveTo(g.x - g.s * 0.04, g.y); c.lineTo(g.x + g.s * 1.04, g.y); c.lineTo(px + g.s * 0.16, py); c.lineTo(px - g.s * 0.16, py); c.closePath(); c.fill();
      var pg = c.createRadialGradient(px, py, 0, px, py, g.s * 0.42);
      pg.addColorStop(0, 'rgba(160,240,255,0.55)'); pg.addColorStop(0.3, 'rgba(90,160,255,0.22)'); pg.addColorStop(1, 'rgba(90,160,255,0)');
      c.fillStyle = pg; c.beginPath(); c.ellipse(px, py, g.s * 0.42, g.s * 0.1, 0, 0, PI * 2); c.fill();
    }
    return cv;
  }

  // Poussière lumineuse qui flotte (habillage : hasard du dessin seulement).
  var poussiere = [];
  for (var pi = 0; pi < 46; pi++) poussiere.push({ x: Math.random(), y: Math.random(), v: 0.006 + Math.random() * 0.016, r: 0.6 + Math.random() * 1.6, p: Math.random() * 6.3, b: Math.random() < 0.3 });
  function peindrePoussiere(c, dt, t) {
    var l = R.l, h = R.h;
    c.globalCompositeOperation = 'lighter';
    for (var i = 0; i < poussiere.length; i++) {
      var q = poussiere[i];
      q.y -= q.v * dt; if (q.y < -0.02) { q.y = 1.02; q.x = Math.random(); }
      var a = 0.25 + 0.25 * Math.sin(t * 1.3 + q.p);
      c.fillStyle = q.b ? 'rgba(255,150,240,' + a + ')' : 'rgba(150,230,255,' + a + ')';
      c.beginPath(); c.arc(q.x * l + Math.sin(t * 0.4 + q.p) * 6, q.y * h, q.r, 0, PI * 2); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  }

  // --- Disposition : grille, modèle miniature, panneau d'avancée -----------------------------------------
  var dispo = { cle: '', g: null, m: null, portrait: true };
  S.dispo = dispo;
  // nb : lignes du panneau ; hautPanneau : sa hauteur mesurée (téléphone tenu droit).
  function disposer(nb, hautPanneau) {
    var l = R.l, h = R.h, portrait = l < h * 0.9;
    var cle = l + 'x' + h + ':' + nb + ':' + hautPanneau;
    if (dispo.cle === cle) return dispo;
    dispo.cle = cle; dispo.portrait = portrait;
    var bas = h < 520 ? 6 : 12;
    if (portrait) {
      // Haut : scores (56 px) et panneau ; bas : modèle miniature à gauche, bouton Tourner à droite.
      var haut = 62 + hautPanneau + 8, barre = Math.min(122, Math.max(96, h * 0.13));
      var dispoH = h - haut - barre - bas;
      // La plaque déborde de 2,5 % de chaque côté (et de ses équerres) : on la fait tenir entière.
      var s = Math.floor(Math.min(l - 16, dispoH) / 1.06);
      var y = haut + Math.max(0, (dispoH - s) * 0.4);
      dispo.g = { x: Math.round((l - s) / 2), y: Math.round(y), s: s };
      var ms = Math.min(barre - 14, 112, l * 0.3);
      dispo.m = { x: 12, y: Math.round(h - bas - ms - 4), s: Math.round(ms) };
      dispo.p = { x: 8, y: 62, l: l - 16, colonnes: nb > 3 ? 2 : 1 };
    } else {
      var hautP = h < 520 ? 54 : 66;
      // Colonne de gauche : modèle miniature, conseil et bouton Tourner ; colonne de droite : panneau.
      var gauche = borne(l * 0.17, 96, 320), droite = borne(l * 0.25, 180, 330);
      var s2 = Math.floor(Math.min(h - hautP - bas - 6, l - gauche - droite - 36) / 1.06);
      var x0 = gauche + 18 + (l - gauche - droite - 36 - s2) / 2;
      dispo.g = { x: Math.round(x0), y: Math.round(hautP + (h - hautP - bas - s2) / 2), s: s2 };
      var ms2 = Math.min(gauche - 20, s2 * 0.5);
      dispo.m = { x: Math.round(gauche - ms2 - 4), y: dispo.g.y + 4, s: Math.round(ms2) };
      dispo.p = { x: Math.round(l - droite - 8), y: hautP, l: Math.round(droite), colonnes: 1 };
    }
    return dispo;
  }

  // --- Vue de ma grille ----------------------------------------------------------------------------------
  // V.m[p] : morceau p à l'écran { x, y (centre), a (angle), q (quarts de tour comptés sans fin), s, flash } ;
  // V.sel : case choisie par moi ; V.der : dernière case touchée ; V.cur : curseur du clavier.
  var V = S.V = { cle: '', m: [], sel: -1, der: -1, cur: 0, clavier: false, attente: [], ph: -1, man: -1, t0: 0, fini: 0, glisse: null, glitch: null };
  S.attente = V.attente;

  function nouvelleVue(e, t, g) {
    V.cle = e.ho + ':' + e.N + ':' + e.man; V.m = [];
    var cs = g.s / e.G;
    for (var p = 0; p < e.N; p++) V.m.push({ x: g.x + ((p % e.G) + 0.5) * cs, y: g.y + (Math.floor(p / e.G) + 0.5) * cs, a: 0, q: 0, s: 1, flash: 0, d: 0 });
    V.der = -1; V.attente.length = 0; V.fini = 0; V.glisse = null;
    if (V.cur >= e.N) V.cur = 0;
  }
  // Grille vue par le joueur : celle de la simulation, plus ses coups envoyés pas encore revenus.
  var vueG = [], vueR = [];
  function grilleVue(e, t, now) {
    var o = t * CM, i;
    for (i = 0; i < e.N; i++) { vueG[i] = e.g[o + i]; vueR[i] = e.r[o + i]; }
    for (i = V.attente.length - 1; i >= 0; i--) if (now - V.attente[i].t > 1.5) V.attente.splice(i, 1);
    for (i = 0; i < V.attente.length; i++) {
      var x = V.attente[i].o, a = x[1], b = x[2], z;
      if (x[0] === 2) { z = vueG[a]; vueG[a] = vueG[b]; vueG[b] = z; z = vueR[a]; vueR[a] = vueR[b]; vueR[b] = z; }
      else if (x[0] === 3) vueR[a] = (vueR[a] + 1) & 3;
    }
  }
  S.justeVu = function (i) { return vueG[i] === i && vueR[i] === 0; };
  S.vueG = vueG; S.vueR = vueR;
  // Un ordre du joueur vient de partir : on le montre tout de suite.
  S.ordreEnvoye = function (o) { if (o && (o[0] === 2 || o[0] === 3)) V.attente.push({ o: o.slice(), t: maintenant() }); };
  // La simulation a joué un de mes coups : il n'est plus en attente.
  S.confirmer = function (type) {
    for (var i = 0; i < V.attente.length; i++) if (V.attente[i].o[0] === type) { V.attente.splice(i, 1); return; }
  };
  S.flash = function (i) { var p = vueG[i]; if (V.m[p]) V.m[p].flash = 1; };

  // Case sous un point de l'écran (−1 : hors de la grille).
  S.caseSous = function (x, y, e) {
    var g = dispo.g;
    if (!g || !e) return -1;
    var cs = g.s / e.G, i = Math.floor((x - g.x) / cs), j = Math.floor((y - g.y) / cs);
    if (i < 0 || j < 0 || i >= e.G || j >= e.G) return -1;
    return j * e.G + i;
  };
  S.centreCase = function (i, e) { var g = dispo.g, cs = g.s / e.G; return { x: g.x + ((i % e.G) + 0.5) * cs, y: g.y + (Math.floor(i / e.G) + 0.5) * cs }; };

  // --- Dessin de la plaque et des morceaux ------------------------------------------------------------------
  function plaque(c, g, teinte, t, presque, fini) {
    var pad = Math.max(6, g.s * 0.025);
    c.fillStyle = 'rgba(8,10,34,0.62)';
    c.fillRect(g.x - pad, g.y - pad, g.s + 2 * pad, g.s + 2 * pad);
    var bord = fini ? 0xffe27a : presque ? 0xffe27a : teinte;
    var a = presque && !fini ? 0.55 + 0.45 * Math.sin(t * 6) : 0.85;
    c.strokeStyle = rgba(bord, a * 0.35); c.lineWidth = 6;
    c.strokeRect(g.x - pad, g.y - pad, g.s + 2 * pad, g.s + 2 * pad);
    c.strokeStyle = rgba(bord, a); c.lineWidth = 1.6;
    c.strokeRect(g.x - pad, g.y - pad, g.s + 2 * pad, g.s + 2 * pad);
    // Coins en équerre, plus lumineux.
    var k = Math.max(12, g.s * 0.07), x0 = g.x - pad - 3, y0 = g.y - pad - 3, x1 = g.x + g.s + pad + 3, y1 = g.y + g.s + pad + 3;
    c.strokeStyle = rgba(0xffffff, 0.9); c.lineWidth = 2.4; c.lineCap = 'square';
    c.beginPath();
    c.moveTo(x0, y0 + k); c.lineTo(x0, y0); c.lineTo(x0 + k, y0);
    c.moveTo(x1 - k, y0); c.lineTo(x1, y0); c.lineTo(x1, y0 + k);
    c.moveTo(x1, y1 - k); c.lineTo(x1, y1); c.lineTo(x1 - k, y1);
    c.moveTo(x0 + k, y1); c.lineTo(x0, y1); c.lineTo(x0, y1 - k);
    c.stroke();
  }
  // Un morceau p de la texture, centré en (x, y), de demi-côté hc, tourné de a.
  function morceau(c, src, e, p, x, y, a, hc, s, juste, lum, enHaut) {
    var n = src.width / e.G, sx = (p % e.G) * n, sy = Math.floor(p / e.G) * n;
    c.save();
    c.translate(x, y); c.rotate(a); if (s !== 1) c.scale(s, s);
    if (enHaut) { c.shadowColor = 'rgba(140,240,255,0.9)'; c.shadowBlur = 18; c.fillStyle = '#000'; c.fillRect(-hc, -hc, 2 * hc, 2 * hc); c.shadowBlur = 0; }
    c.drawImage(src, sx, sy, n, n, -hc, -hc, 2 * hc, 2 * hc);
    if (lum > 0) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,255,255,' + (lum * 0.55) + ')'; c.fillRect(-hc, -hc, 2 * hc, 2 * hc); c.globalCompositeOperation = 'source-over'; }
    c.lineWidth = juste ? 2 : 1;
    c.strokeStyle = juste ? 'rgba(120,255,210,0.95)' : 'rgba(170,220,255,0.38)';
    c.strokeRect(-hc + 0.5, -hc + 0.5, 2 * hc - 1, 2 * hc - 1);
    c.restore();
  }

  // Ma grille : la vue (simulation + coups en attente), morceaux qui glissent et tournent.
  function majGrille(c, e, t, moi, g, now, dt, demo) {
    var ph = e.ph, G = e.G, N = e.N, cs = g.s / G;
    if (V.cle !== e.ho + ':' + N + ':' + e.man) nouvelleVue(e, t, g);
    if (ph !== V.ph) {
      if (ph === 1 && V.ph === 0) { V.t0 = now; for (var p0 = 0; p0 < N; p0++) V.m[p0].d = 0.05 + ((p0 * 7) % N) * 0.6 / N; }
      if (ph === 0) { V.sel = -1; V.attente.length = 0; }
      V.ph = ph;
    }
    grilleVue(e, t, now);
    var fini = !!e.fi[t];
    if (fini && !V.fini) V.fini = now;
    var ecart = fini ? Math.max(0, 1 - (now - V.fini) * 2) : 1;
    var hc = cs / 2 - Math.max(1.2, cs * 0.035) * ecart;
    var k = 1 - Math.exp(-dt * 14), i, p, m;
    var src = texture(e.ho, now);
    var dessus = [];
    for (i = 0; i < N; i++) {
      p = ph === 0 ? i : vueG[i];
      m = V.m[p];
      var r = ph === 0 ? 0 : vueR[i];
      if (ph !== 0) { var dq = ((r - m.q) % 4 + 4) % 4; m.q += dq; }
      else m.q = 0;
      var tx = g.x + ((i % G) + 0.5) * cs, ty = g.y + (Math.floor(i / G) + 0.5) * cs;
      var attendre = ph === 1 && now - V.t0 < m.d;
      if (!attendre) {
        m.x += (tx - m.x) * k; m.y += (ty - m.y) * k;
        m.a += (m.q * PI / 2 - m.a) * k;
      }
      var loin = Math.hypot(tx - m.x, ty - m.y) / cs;
      m.s = 1 + Math.min(0.12, loin * 0.12);
      m.flash = Math.max(0, m.flash - dt * 2.2);
      var juste = ph !== 0 && vueG[i] === i && vueR[i] === 0;
      var choisi = !demo && i === V.sel && ph === 1;
      if (V.glisse && V.glisse.i === i && V.glisse.bouge) { dessus.push({ p: p, x: V.glisse.x, y: V.glisse.y, a: m.a, s: 1.1, juste: false, lum: 0.15, haut: true }); continue; }
      if (choisi || loin > 0.05) { dessus.push({ p: p, x: m.x, y: m.y, a: m.a, s: choisi ? 1.08 + 0.02 * Math.sin(now * 6) : m.s, juste: juste, lum: m.flash + (choisi ? 0.12 : 0), haut: choisi }); continue; }
      var lum = m.flash;
      // Petit brouillage de l'hologramme (habillage) : un morceau faux tremble un instant.
      var gx = 0;
      if (V.glitch && V.glitch.i === i && now < V.glitch.f && !juste) gx = Math.sin(now * 90) * cs * 0.04;
      morceau(c, src, e, p, m.x + gx, m.y, m.a, hc, 1, juste && ecart > 0.02, lum, false);
    }
    if (!demo && ph === 1 && (!V.glitch || now > V.glitch.f + 1.6) && Math.random() < dt * 0.7) V.glitch = { i: Math.floor(Math.random() * N), f: now + 0.16 };
    for (i = 0; i < dessus.length; i++) { var d = dessus[i]; morceau(c, src, e, d.p, d.x, d.y, d.a, hc, d.s, d.juste, d.lum, d.haut); }
    // Lumière qui balaie l'image reconstituée.
    if (fini) {
      var u = ((now - V.fini) * 0.6) % 1.6;
      if (u < 1) {
        c.save(); c.beginPath(); c.rect(g.x, g.y, g.s, g.s); c.clip();
        var bx = g.x - g.s * 0.4 + u * g.s * 1.8, gr = c.createLinearGradient(bx - g.s * 0.2, 0, bx + g.s * 0.2, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,250,210,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.fillRect(g.x, g.y, g.s, g.s);
        c.restore();
      }
    }
    if (demo) return;
    // Cases choisies par mes coéquipiers : pointillés de leur couleur.
    for (var c2 = 0; c2 < e.nc; c2++) {
      if (c2 === moi || !e.ac[c2] || e.eq[c2] !== t || e.se[c2] < 0 || ph !== 1) continue;
      var q = S.centreCase(e.se[c2], e);
      c.save(); c.setLineDash([6, 5]); c.lineDashOffset = -now * 20;
      c.strokeStyle = F.css(F.couleur(e, c2)); c.lineWidth = 3;
      c.strokeRect(q.x - cs / 2 + 2, q.y - cs / 2 + 2, cs - 4, cs - 4);
      c.restore();
    }
    // Curseur du clavier : équerres blanches qui clignotent.
    if (V.clavier && ph === 1 && !fini) {
      var cc = S.centreCase(V.cur, e), h2 = cs / 2 - 1, kk = cs * 0.22, a = 0.6 + 0.4 * Math.sin(now * 7);
      c.strokeStyle = 'rgba(255,255,255,' + a + ')'; c.lineWidth = 3;
      c.beginPath();
      c.moveTo(cc.x - h2, cc.y - h2 + kk); c.lineTo(cc.x - h2, cc.y - h2); c.lineTo(cc.x - h2 + kk, cc.y - h2);
      c.moveTo(cc.x + h2 - kk, cc.y - h2); c.lineTo(cc.x + h2, cc.y - h2); c.lineTo(cc.x + h2, cc.y - h2 + kk);
      c.moveTo(cc.x + h2, cc.y + h2 - kk); c.lineTo(cc.x + h2, cc.y + h2); c.lineTo(cc.x + h2 - kk, cc.y + h2);
      c.moveTo(cc.x - h2 + kk, cc.y + h2); c.lineTo(cc.x - h2, cc.y + h2); c.lineTo(cc.x - h2, cc.y + h2 - kk);
      c.stroke();
    }
    // Ma case choisie : liseré blanc qui palpite.
    if (V.sel >= 0 && ph === 1) {
      var cs2 = S.centreCase(V.sel, e), hh = cs / 2 * 1.1;
      c.strokeStyle = 'rgba(255,255,255,' + (0.7 + 0.3 * Math.sin(now * 8)) + ')'; c.lineWidth = 3;
      c.save(); c.translate(cs2.x, cs2.y); c.strokeRect(-hh, -hh, 2 * hh, 2 * hh); c.restore();
    }
  }

  // Modèle miniature : l'image entière, dans un cadre.
  function modele(c, e, m, now, fini) {
    if (!m || m.s < 30) return;
    var src = texture(e.ho, now);
    c.fillStyle = 'rgba(6,8,26,0.8)'; c.fillRect(m.x - 4, m.y - 4, m.s + 8, m.s + 8);
    c.globalAlpha = 0.92; c.drawImage(src, m.x, m.y, m.s, m.s); c.globalAlpha = 1;
    c.strokeStyle = fini ? 'rgba(255,226,122,0.95)' : 'rgba(150,230,255,0.75)'; c.lineWidth = 1.6;
    c.strokeRect(m.x - 4, m.y - 4, m.s + 8, m.s + 8);
  }

  // --- Panneau d'avancée (HTML) -------------------------------------------------------------------------------
  var PA = { el: null, cle: '', lignes: [], haut: -1, place: '' };
  function equipesDe(e) {
    var l = [];
    for (var t = 0; t < e.nt; t++) for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) { l.push(t); break; }
    return l;
  }
  function membres(e, t) { var l = []; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) l.push(c); return l; }
  // Nom d'une ligne : le joueur (chacun pour soi) ou l'équipe et ses membres ; jamais « robot » ici.
  function nomsDe(e, t, moi) {
    var mb = membres(e, t);
    if (e.nt === e.n) return { titre: mb[0] === moi ? F.T('nom.toi') : (F.noms.nom(mb[0]) || F.nomCamp(e, mb[0], moi)), sous: '' };
    return { titre: F.nomEquipe(e, t), sous: mb.map(function (c) { return c === moi ? F.T('nom.toi') : (F.noms.nom(c) || F.nomCamp(e, c, moi)); }).join(', ') };
  }
  function construirePanneau(e, moi) {
    if (!PA.el) PA.el = document.getElementById('avancee');
    var z = PA.el; if (!z) return 0;
    var mon = e.eq[moi], l = equipesDe(e), cle;
    l.sort(function (a, b) { return a === mon ? -1 : b === mon ? 1 : a - b; });
    var noms = l.map(function (t) { var n = nomsDe(e, t, moi); return n.titre + '|' + n.sous; }).join(';');
    cle = l.join(',') + ':' + noms + ':' + e.N + ':' + R.l + 'x' + R.h;
    if (PA.cle === cle) return PA.lignes.length;
    PA.cle = cle; PA.haut = -1; PA.place = '';
    F.vider(z); PA.lignes = [];
    l.forEach(function (t) {
      var n = nomsDe(e, t, moi);
      var li = F.creer('div', 'av-ligne' + (t === mon ? ' moi' : ''));
      li.style.setProperty('--teinte', F.css(F.couleurEquipe(t)));
      var mini = F.creer('canvas', 'av-mini');
      li.appendChild(mini);
      var tx = F.creer('div', 'av-texte');
      var nm = F.creer('div', 'av-nom', n.titre);
      if (n.sous) nm.appendChild(F.creer('small', '', n.sous));
      tx.appendChild(nm);
      var barre = F.creer('div', 'av-barre'), plein = F.creer('i');
      barre.appendChild(plein); tx.appendChild(barre);
      li.appendChild(tx);
      var nb = F.creer('b', 'av-n', '');
      li.appendChild(nb);
      z.appendChild(li);
      PA.lignes.push({ t: t, li: li, mini: mini, plein: plein, nb: nb, masque: '', ok: -1, etat: '' });
    });
    return PA.lignes.length;
  }
  function peindreMini(x, e) {
    var cv = x.mini, taille = cv.clientWidth || 28, pr = Math.min(2, window.devicePixelRatio || 1);
    var px = Math.round(taille * pr);
    if (cv.width !== px) { cv.width = cv.height = px; x.masque = ''; }
    var o = x.t * CM, m = '', i;
    for (i = 0; i < e.N; i++) m += e.g[o + i] === i && e.r[o + i] === 0 ? '1' : '0';
    if (x.masque === m) return;
    x.masque = m;
    var c = cv.getContext('2d'), G = e.G, cs = px / G, coul = F.couleurEquipe(x.t);
    c.clearRect(0, 0, px, px);
    c.fillStyle = 'rgba(10,12,34,0.9)'; c.fillRect(0, 0, px, px);
    for (i = 0; i < e.N; i++) {
      c.fillStyle = m[i] === '1' ? rgba(coul, 0.95) : 'rgba(120,140,200,0.22)';
      c.fillRect((i % G) * cs + 1, Math.floor(i / G) * cs + 1, cs - 2, cs - 2);
    }
  }
  function majPanneau(e, moi) {
    var meilleur = 0, i;
    for (i = 0; i < PA.lignes.length; i++) meilleur = Math.max(meilleur, e.fi[PA.lignes[i].t] ? e.N + 1 : e.ok[PA.lignes[i].t]);
    for (i = 0; i < PA.lignes.length; i++) {
      var x = PA.lignes[i], t = x.t, ok = e.ok[t];
      peindreMini(x, e);
      if (x.ok !== ok) { x.ok = ok; x.plein.style.width = Math.round(ok * 100 / e.N) + '%'; x.nb.textContent = ok + '/' + e.N; }
      var etat = (e.fi[t] ? ' fini' : '') + (e.pq[t] && !e.fi[t] ? ' presque' : '') + (meilleur > 0 && (e.fi[t] ? e.N + 1 : ok) === meilleur ? ' tete' : '');
      if (x.etat !== etat) { x.etat = etat; x.li.className = 'av-ligne' + (t === e.eq[moi] ? ' moi' : '') + etat; }
    }
  }
  function placerPanneau(d) {
    if (!PA.el) return;
    var p = d.p, cle = p.x + ',' + p.y + ',' + p.l + ',' + p.colonnes + ',' + d.portrait;
    if (PA.place === cle) return;
    PA.place = cle;
    PA.el.style.left = p.x + 'px'; PA.el.style.top = p.y + 'px'; PA.el.style.width = p.l + 'px';
    PA.el.className = 'avancee' + (p.colonnes === 2 ? ' deux' : '') + (d.portrait ? ' bande' : ' colonne');
  }

  // --- Partie --------------------------------------------------------------------------------------------
  S.entrer = function (e, M) {
    V.cle = ''; V.ph = -1; V.sel = -1; V.attente.length = 0; V.clavier = false; V.glisse = null;
    PA.cle = ''; PA.haut = -1; PA.place = ''; dispo.cle = '';
    if (!PA.el) PA.el = document.getElementById('avancee');
    if (PA.el) PA.el.classList.remove('hidden');
  };
  S.quitter = function () { V.attente.length = 0; V.glisse = null; if (PA.el) { F.vider(PA.el); PA.cle = ''; } };

  S.dessiner = function (e, prec, alpha, M, dt) {
    var c = R.c; if (!c || !e) return;
    R.image++;
    var now = maintenant(), moi = M ? M.moi : 0, t = e.eq[moi];
    // Panneau d'abord (sa hauteur décide de la place de la grille sur un téléphone tenu droit).
    var nb = construirePanneau(e, moi);
    // Téléphone tenu droit : la hauteur du panneau est mesurée une fois (à sa construction).
    if (R.l < R.h * 0.9 && PA.el && PA.haut < 0) {
      placerPanneau({ p: { x: 8, y: 62, l: R.l - 16, colonnes: nb > 3 ? 2 : 1 }, portrait: true });
      PA.haut = PA.el.offsetHeight || 0;
      // Le conseil se pose juste sous le panneau : il ne cache ni ma ligne ni le gros de la grille.
      document.documentElement.style.setProperty('--coach-y', (62 + PA.haut + 6) + 'px');
    }
    var hautP = R.l < R.h * 0.9 ? Math.max(0, PA.haut) : 0;
    var d = disposer(nb, hautP);
    R.besoin = d.g.s * R.pr;
    placerPanneau(d);
    majPanneau(e, moi);
    c.setTransform(R.pr, 0, 0, R.pr, 0, 0);
    c.drawImage(peindreSalle(d.g), 0, 0, R.l, R.h);
    peindrePoussiere(c, dt, now);
    var fini = !!e.fi[t];
    plaque(c, d.g, H.teinte(e.ho), now, !!e.pq[t] && e.ph === 1, fini);
    majGrille(c, e, t, moi, d.g, now, dt, false);
    modele(c, e, d.m, now, fini);
    // Bouton Tourner : seulement quand les morceaux sont tournés.
    var b = document.getElementById('act-tourner');
    if (b) { var voir = (e.fl & O.F_TOURNE) ? '' : 'none'; if (b.style.display !== voir) b.style.display = voir; b.classList.toggle('attente', e.ph !== 1 || fini); }
  };

  // Étiquettes : seulement mes coéquipiers, au-dessus du morceau qu'ils tiennent (les autres joueurs sont
  // nommés dans le panneau d'avancée).
  S.positionEcran = function (e, c) {
    var M = F.jeu && F.jeu.M;
    if (!M || !dispo.g || c === M.moi || e.eq[c] !== e.eq[M.moi] || e.ph !== 1 || e.se[c] < 0) return null;
    var cs = dispo.g.s / e.G, q = S.centreCase(e.se[c], e);
    return { x: q.x, y: q.y - cs * 0.42 };
  };

  // --- Menus : des robots reconstituent un hologramme derrière les écrans --------------------------------------
  var demo = { s: null, acc: 0, graine: 7 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [3, 2, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 40; k++) demo.s.avancer([]);
    demo.acc = 0; V.cle = ''; V.ph = -1;
  }
  S.menu = function (dt) {
    if (S.modeAffiche || !R.c) return;
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, c = R.c, now = maintenant();
    R.image++;
    var s = Math.round(Math.min(R.l * 0.86, R.h * 0.62, 560)), g = { x: Math.round((R.l - s) / 2), y: Math.round(R.h * 0.5 - s / 2), s: s };
    c.setTransform(R.pr, 0, 0, R.pr, 0, 0);
    c.drawImage(peindreSalle(g), 0, 0, R.l, R.h);
    peindrePoussiere(c, dt, now);
    plaque(c, g, H.teinte(e.ho), now, false, !!e.fi[0]);
    majGrille(c, e, 0, 0, g, now, dt, true);
  };

  // --- Affiche (window.JEL_AFFICHE) : la méduse en morceaux lumineux, presque reconstituée ; trois morceaux
  // encore tournés, un morceau qui s'envole vers sa place ; fragments d'autres hologrammes qui flottent.
  S.affiche = function () { S.modeAffiche = true; dessinerAffiche(); };
  function dessinerAffiche() {
    var c = R.c; if (!c) return;
    var l = R.l, h = R.h, now = 1.3;
    c.setTransform(R.pr, 0, 0, R.pr, 0, 0);
    var s = Math.round(Math.min(l * 0.86, h * 0.62)), g = { x: Math.round((l - s) / 2), y: Math.round(h * 0.47 - s / 2), s: s };
    salle.cle = '';
    c.drawImage(peindreSalle(g), 0, 0, l, h);
    // Halo coloré de la salle (l'affiche doit être lumineuse, même dans le noir).
    var halo = c.createRadialGradient(l * 0.5, h * 0.46, 0, l * 0.5, h * 0.46, Math.max(l, h) * 0.7);
    halo.addColorStop(0, 'rgba(70,120,255,0.55)'); halo.addColorStop(0.5, 'rgba(150,60,220,0.3)'); halo.addColorStop(1, 'rgba(20,10,60,0.1)');
    c.globalCompositeOperation = 'lighter'; c.fillStyle = halo; c.fillRect(0, 0, l, h); c.globalCompositeOperation = 'source-over';
    // La méduse, recadrée pour remplir la grille (le héros de l'affiche se voit en grand).
    var ts = 512, brut = document.createElement('canvas'); brut.width = brut.height = 640;
    H.peindre(brut.getContext('2d'), 2, 640, now);
    var src = document.createElement('canvas'); src.width = src.height = ts;
    src.getContext('2d').drawImage(brut, 0.1 * 640, 0.1 * 640, 0.84 * 640, 0.84 * 640, 0, 0, ts, ts);
    var fake = { G: 4 };
    // Fragments d'autres hologrammes qui flottent dans la salle.
    var frag = [[7, 0.11, 0.12, -0.3, 0.16], [0, 0.88, 0.1, 0.25, 0.15], [10, 0.1, 0.86, 0.35, 0.13], [6, 0.9, 0.84, -0.2, 0.14], [15, 0.5, 0.92, 0.12, 0.1]];
    frag.forEach(function (f, k) {
      var fs = document.createElement('canvas'); fs.width = fs.height = 256; H.peindre(fs.getContext('2d'), f[0], 256, now);
      var z = Math.round(l * f[4]);
      c.save(); c.translate(l * f[1], h * f[2]); c.rotate(f[3]);
      c.shadowColor = 'rgba(140,230,255,0.8)'; c.shadowBlur = 16; c.fillStyle = '#000'; c.fillRect(-z / 2, -z / 2, z, z); c.shadowBlur = 0;
      c.globalAlpha = 0.9; c.drawImage(fs, (k % 2) * 128, 64, 128, 128, -z / 2, -z / 2, z, z); c.globalAlpha = 1;
      c.strokeStyle = 'rgba(170,230,255,0.7)'; c.lineWidth = 1.5; c.strokeRect(-z / 2, -z / 2, z, z);
      c.restore();
    });
    plaque(c, g, H.teinte(2), now, false, false);
    var cs = s / 4, hc = cs / 2 - 2;
    // Morceaux : 3 tournés, 2 échangés (dont un qui s'envole), les autres à leur place.
    var tour = { 2: 1, 13: 3, 11: 2 }, vole = 6, cible = 9;
    for (var i = 0; i < 16; i++) {
      var p = i === cible ? vole : i === vole ? -1 : i, x = g.x + ((i % 4) + 0.5) * cs, y = g.y + (Math.floor(i / 4) + 0.5) * cs;
      if (p < 0) { c.strokeStyle = 'rgba(160,230,255,0.6)'; c.setLineDash([5, 5]); c.strokeRect(x - hc, y - hc, 2 * hc, 2 * hc); c.setLineDash([]); continue; }
      var r = tour[i] || 0;
      morceau(c, src, fake, p, x, y, r * PI / 2, hc, 1, false, 0, false);
    }
    // Le morceau 9 s'envole vers sa place (la case 6 vide), soulevé et lumineux.
    var a = { x: g.x + 2.5 * cs + cs * 0.18, y: g.y + 1.5 * cs + cs * 0.55 };
    morceau(c, src, fake, cible, a.x, a.y, -0.16, hc, 1.14, false, 0.18, true);
    c.globalCompositeOperation = 'lighter';
    var tr = c.createLinearGradient(g.x + 1.5 * cs, g.y + 2.5 * cs, a.x, a.y);
    tr.addColorStop(0, 'rgba(140,240,255,0)'); tr.addColorStop(1, 'rgba(140,240,255,0.55)');
    c.strokeStyle = tr; c.lineWidth = cs * 0.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(g.x + 1.5 * cs, g.y + 2.5 * cs); c.lineTo(a.x, a.y); c.stroke();
    c.globalCompositeOperation = 'source-over';
    for (var j = 0; j < 46; j++) { var q = poussiere[j]; c.fillStyle = q.b ? 'rgba(255,160,240,0.6)' : 'rgba(160,235,255,0.6)'; c.beginPath(); c.arc(q.x * l, q.y * h, q.r * 1.3, 0, PI * 2); c.fill(); }
  }
})();
