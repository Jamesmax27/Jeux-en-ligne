  // =============================================================================================
  // Arènes. Chacune est décrite pour une moitié puis recopiée par symétrie centrale (x, z) → (−x, −z) :
  // les deux équipes ont exactement le même terrain (drapeau, apparitions, bonus, tremplins, portails).
  // Ce qui est au centre (sym = false) n'est écrit qu'une fois.
  // Matières (rendu) : voir MATIERES. Le décor sans collision (lampes, antennes, câbles…) est ajouté par le rendu.
  // =============================================================================================

  // (les arènes intérieures de la version 3 ajoutent les matières 12 et suivantes ; on n'en retire ni n'en déplace jamais)
  var MATIERES = ['roche', 'metal', 'grille', 'acier', 'pierre', 'glace', 'cristal', 'coque', 'verre', 'energie', 'beton', 'or',
    'blanc', 'carrelage', 'rouille', 'brique', 'sombre', 'jaune', 'terre', 'marbre', 'obsidienne', 'cuivre'];
  var M_ROCHE = 0, M_METAL = 1, M_GRILLE = 2, M_ACIER = 3, M_PIERRE = 4, M_GLACE = 5, M_CRISTAL = 6, M_COQUE = 7, M_VERRE = 8, M_ENERGIE = 9, M_BETON = 10, M_OR = 11;
  var M_BLANC = 12, M_CARRELAGE = 13, M_ROUILLE = 14, M_BRIQUE = 15, M_SOMBRE = 16, M_JAUNE = 17, M_TERRE = 18, M_MARBRE = 19, M_OBSIDIENNE = 20, M_CUIVRE = 21;

  function Plan(id, borne, vide) {
    this.id = id; this.borne = borne; this.vide = vide;
    this.S = []; this.padsBruts = []; this.teles = []; this.grav = []; this.app = []; this.obj = []; this.drap = []; this.zones = []; this.lum = []; this.hn = [];
    this.asc = []; this.portes = []; this.dangers = [];
  }
  var PP = Plan.prototype;
  PP.bloc = function (x0, y0, z0, x1, y1, z1, m, sym) {
    var s = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), r: 0, h0: 0, h1: 0, m: m | 0 };
    this.S.push(s);
    if (sym) this.S.push({ x0: -s.x1, y0: s.y0, z0: -s.z1, x1: -s.x0, y1: s.y1, z1: -s.z0, r: 0, h0: 0, h1: 0, m: s.m });
    return this;
  };
  // Dalle de dessus y et d'épaisseur ep.
  PP.dalle = function (x0, z0, x1, z1, y, ep, m, sym) { return this.bloc(x0, y - ep, z0, x1, y, z1, m, sym); };
  // Rampe sur [x0, x1] × [z0, z1] : base y0 ; dessus hA du côté x0 (ou z0), hB du côté x1 (ou z1).
  PP.rampe = function (x0, z0, x1, z1, y0, hA, hB, axe, m, sym) {
    var ax = Math.min(x0, x1), bx = Math.max(x0, x1), az = Math.min(z0, z1), bz = Math.max(z0, z1);
    var r = axe === 'x' ? 1 : 2;
    var s = { x0: ax, y0: y0, z0: az, x1: bx, y1: Math.max(hA, hB), z1: bz, r: r, h0: hA, h1: hB, m: m | 0 };
    this.S.push(s);
    // miroir : le côté x0 devient le côté x1 (−x1 < −x0) : les hauteurs s'échangent
    if (sym) this.S.push({ x0: -bx, y0: y0, z0: -bz, x1: -ax, y1: s.y1, z1: -az, r: r, h0: hB, h1: hA, m: s.m });
    return this;
  };
  PP.pilier = function (x, z, y0, y1, l, m, sym) { return this.bloc(x - l / 2, y0, z - l / 2, x + l / 2, y1, z + l / 2, m, sym); };
  // Tremplin en (x, y, z) qui lance vers la cible (tx, ty, tz), arc de « arc » m au-dessus du plus haut des deux.
  PP.tremplin = function (x, y, z, tx, ty, tz, sym, arc) {
    this.padsBruts.push({ x: x, y: y, z: z, tx: tx, ty: ty, tz: tz, arc: arc || 2.5 });
    if (sym) this.padsBruts.push({ x: -x, y: y, z: -z, tx: -tx, ty: ty, tz: -tz, arc: arc || 2.5 });
    return this;
  };
  // Portail : entrer en (x, y, z), sortir en (dx, dy, dz) en regardant vers dl (et poussé de 1,6 m devant).
  PP.portail = function (x, y, z, dx, dy, dz, dl, sym) {
    var t = { x: x, y: y, z: z, r: 0.95, dx: dx + F.sin(dl) * 1.6, dy: dy, dz: dz - F.cos(dl) * 1.6, dl: dl, ax: dx, az: dz };
    this.teles.push(t);
    if (sym) this.teles.push({ x: -x, y: y, z: -z, r: 0.95, dx: -t.dx, dy: dy, dz: -t.dz, dl: angleNorm(dl + PI), ax: -dx, az: -dz });
    return this;
  };
  // Mur droit de (x0, z0) à (x1, z1), parallèle à x ou à z, d'épaisseur ep centrée sur la ligne, du sol y à y + h.
  // trous : [[a, b, h0, h1], …] : de a à b mètres depuis (x0, z0), de h0 à h1 au-dessus de y (porte : h0 = 0).
  PP.mur = function (x0, z0, x1, z1, y, h, ep, trous, m, sym) {
    var axeX = abs(z1 - z0) < abs(x1 - x0), L = axeX ? abs(x1 - x0) : abs(z1 - z0), e = ep / 2, self = this;
    var sx = axeX ? (x1 > x0 ? 1 : -1) : 0, sz = axeX ? 0 : (z1 > z0 ? 1 : -1);
    function morceau(a, b, ya, yb) {
      if (b - a < 0.01 || yb - ya < 0.01) return;
      var ax = x0 + sx * a, az = z0 + sz * a, bx = x0 + sx * b, bz = z0 + sz * b;
      if (axeX) self.bloc(ax, y + ya, z0 - e, bx, y + yb, z0 + e, m, sym);
      else self.bloc(x0 - e, y + ya, az, x0 + e, y + yb, bz, m, sym);
    }
    var l = (trous || []).slice().sort(function (u, v) { return u[0] - v[0]; }), c = 0;
    for (var i = 0; i < l.length; i++) {
      var t = l[i], h0 = t[2] || 0, h1 = t[3] === undefined ? 3.2 : t[3];
      morceau(c, t[0], 0, h);
      morceau(t[0], t[1], 0, h0);
      morceau(t[0], t[1], h1, h);
      c = t[1];
    }
    morceau(c, L, 0, h);
    return this;
  };
  // Toits et dessus de murs qu'on n'atteint pas : pas de points de navigation au-dessus de y dans le rectangle.
  PP.horsNav = function (x0, z0, x1, z1, y, sym) {
    this.hn.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y]);
    if (sym) this.hn.push([-Math.max(x0, x1), -Math.max(z0, z1), -Math.min(x0, x1), -Math.min(z0, z1), y]);
    return this;
  };
  PP.gravite = function (x0, y0, z0, x1, y1, z1, g, sym) {
    var a = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), g: g };
    this.grav.push(a);
    if (sym) this.grav.push({ x0: -a.x1, y0: a.y0, z0: -a.z1, x1: -a.x0, y1: a.y1, z1: -a.z0, g: g });
    return this;
  };
  // Apparition de l'équipe 0 (le miroir est celle de l'équipe 1) ; l : lacet du regard.
  PP.apparition = function (x, y, z, l) {
    this.app.push({ x: x, y: y, z: z, l: l, e: 0 });
    this.app.push({ x: -x, y: y, z: -z, l: angleNorm(l + PI), e: 1 });
    return this;
  };
  PP.objet = function (t, x, y, z, sym) {
    this.obj.push({ t: t, x: x, y: y, z: z });
    if (sym) this.obj.push({ t: t, x: -x, y: y, z: -z });
    return this;
  };
  PP.drapeau = function (x, y, z) {
    this.drap.push({ x: x, y: y, z: z });
    this.drap.push({ x: -x, y: y, z: -z });
    return this;
  };
  PP.zone = function (x, y, z, r, sym) {
    this.zones.push({ x: x, y: y, z: z, r: r });
    if (sym) this.zones.push({ x: -x, y: y, z: -z, r: r });
    return this;
  };
  // Ascenseur : colonne de rayon R.ascenseurRayon au pied (x, y, z) qui porte le pilote jusqu'à « haut »,
  // puis le pousse vers dl (lacet) sur le palier du haut. La gaine reste vide (aucun solide dedans).
  PP.ascenseur = function (x, y, z, haut, dl, sym) {
    this.asc.push({ x: x, y: y, z: z, h: haut, r: R.ascenseurRayon, dl: dl });
    if (sym) this.asc.push({ x: -x, y: y, z: -z, h: haut, r: R.ascenseurRayon, dl: angleNorm(dl + PI) });
    return this;
  };
  // Porte automatique au sol (x, y, z) : panneau de largeur l et de hauteur h, dans le plan x (axe 'x') ou z.
  // Elle ne gêne jamais la marche ; fermée, elle arrête les tirs, les boules, les souffles et les regards.
  PP.porte = function (x, y, z, axe, l, h, sym) {
    var ex = axe === 'x' ? l / 2 : 0.15, ez = axe === 'x' ? 0.15 : l / 2;
    var d = { x0: x - ex, y0: y, z0: z - ez, x1: x + ex, y1: y + h, z1: z + ez, r: 0, h0: 0, h1: 0, m: 0, cx: x, cy: y, cz: z, axe: axe === 'x' ? 0 : 1 };
    this.portes.push(d);
    if (sym) this.portes.push({ x0: -d.x1, y0: d.y0, z0: -d.z1, x1: -d.x0, y1: d.y1, z1: -d.z0, r: 0, h0: 0, h1: 0, m: 0, cx: -x, cy: y, cz: -z, axe: d.axe });
    return this;
  };
  // Zone dangereuse (0 lave, 1 acide, 2 plasma) : un pilote dont les pieds y sont perd de la vie à chaque pas.
  PP.danger = function (x0, y0, z0, x1, y1, z1, sorte, sym) {
    var d = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), s: sorte | 0 };
    this.dangers.push(d);
    if (sym) this.dangers.push({ x0: -d.x1, y0: d.y0, z0: -d.z1, x1: -d.x0, y1: d.y1, z1: -d.z0, s: d.s });
    return this;
  };
  // Lampe du décor (rendu seulement) : couleur et portée.
  PP.lampe = function (x, y, z, r, v, b, p, sym) {
    this.lum.push([x, y, z, r, v, b, p]);
    if (sym) this.lum.push([-x, y, -z, r, v, b, p]);
    return this;
  };

  // Vitesse de départ d'un tremplin : d'abord le calcul simple (gravité du point de départ), puis la
  // vitesse horizontale corrigée en simulant le vol pas à pas (une zone de gravité faible traversée
  // allonge le saut) : le corps retombe à la hauteur visée au bon endroit.
  function lancerTremplin(A, p) {
    var g = R.gravite * graviteEn(A, p.x, p.y + 0.9, p.z);
    var haut = Math.max(p.y, p.ty) + p.arc;
    var vy = F.sqrt(2 * g * (haut - p.y)), tMonte = vy / g, tDescend = F.sqrt(2 * (haut - p.ty) / g), T = tMonte + tDescend;
    var vx = (p.tx - p.x) / T, vz = (p.tz - p.z) / T, D = F.sqrt((p.tx - p.x) * (p.tx - p.x) + (p.tz - p.z) * (p.tz - p.z));
    for (var it = 0; it < 10 && D > 0.5; it++) {
      var px = p.x, py = p.y + 0.05, pz = p.z, wy = vy, t = 0, d = -1;
      for (var n = 0; n < 600; n++) {
        wy -= R.gravite * graviteEn(A, px, py + 0.9, pz) * TICK;
        if (wy < -R.chuteMax) wy = -R.chuteMax;
        px += vx * TICK; py += wy * TICK; pz += vz * TICK; t += TICK;
        if (wy < 0 && py <= p.ty) { d = F.sqrt((px - p.x) * (px - p.x) + (pz - p.z) * (pz - p.z)); break; }
      }
      if (d <= 0) break;
      T = t;
      var k = D / d;
      vx = vx * k; vz = vz * k;
      if (abs(k - 1) < 0.002) break;
    }
    return { x: p.x, y: p.y, z: p.z, r: 1.0, vx: vx, vy: vy, vz: vz, tx: p.tx, ty: p.ty, tz: p.tz, T: T };
  }

  // --- Les six arènes -----------------------------------------------------------------------
  // ambiance : ciel (rendu) ; petite : arène pour 2 à 4 (duel, 2 contre 2).
  var DEFS = {
    // 1. Forge de l'astéroïde : roche creusée, puits du noyau en fusion, passerelles, deux tours.
    forge: function () {
      var P = new Plan('forge', 30, -30);
      P.petite = 1;
      // sol de roche autour du puits central
      P.bloc(-22, -6, -22, 22, 0, -5, M_ROCHE, true);
      P.bloc(-22, -6, -5, -5, 0, 5, M_ROCHE, true);
      P.bloc(-5, -9, -5, 5, -6, 5, M_ENERGIE, false);            // fond du puits (noyau tiède)
      // remparts de roche
      P.bloc(-25, -6, -25, 25, 3.5, -22, M_ROCHE, true);
      P.bloc(-25, -6, -22, -22, 3.5, 22, M_ROCHE, true);
      // rampes du puits
      P.rampe(-5, -3, -2.6, 5, -8, -6, 0, 'z', M_GRILLE, true);
      // passerelles nord et sud (y = 4) et leurs piliers
      P.dalle(-16, -22, 16, -18.5, 4, 0.4, M_GRILLE, true);
      P.pilier(-12, -20.2, 0, 3.6, 0.7, M_ACIER, true).pilier(0, -20.2, 0, 3.6, 0.7, M_ACIER, true).pilier(12, -20.2, 0, 3.6, 0.7, M_ACIER, true);
      P.rampe(6, -18.5, 16, -15.6, -0.5, 0, 4, 'x', M_GRILLE, true);
      // tours ouest et est (y = 7) : base du drapeau
      P.bloc(-22, 0, -4.5, -15, 7, 4.5, M_METAL, true);
      P.rampe(-15, 1.6, -5, 4.2, -0.5, 7, 0, 'x', M_METAL, true);
      P.bloc(-22, 7, -4.5, -21.4, 8.2, 4.5, M_ACIER, true);       // muret derrière le drapeau
      // plateforme suspendue au-dessus du puits
      P.bloc(-1.6, 6.6, -1.6, 1.6, 7, 1.6, M_ACIER, false);
      // abris (caisses, murets)
      P.bloc(-11, 0, -2.6, -9.6, 1.3, -1.2, M_METAL, true);
      P.bloc(-15, 0, 9, -12, 1, 10, M_ACIER, true);
      P.bloc(-9, 0, -13, -7.6, 2.2, -11.6, M_METAL, true);
      P.bloc(8, 0, -11, 11, 1.1, -10, M_ACIER, true);
      P.bloc(-20, 0, 14, -18, 2.6, 16, M_ROCHE, true);
      P.bloc(4, 0, 15, 5.4, 1.4, 16.4, M_METAL, true);
      // tremplins du puits vers la plateforme suspendue, du sol vers la tour
      P.tremplin(0, -6, -3.8, 0, 7, -0.6, true, 2);
      P.tremplin(-12, 0, -6.5, -18.5, 7, -1.5, true, 3);
      // portails : sommet de la tour ↔ coin opposé du sol
      P.portail(-21, 7, 3.2, 18.5, 0, 18.5, angleNorm(-3 * PI / 4 + PI), true);
      P.portail(-19.5, 0, -19.5, -15, 4, -20.2, PI / 2, true);
      // drapeaux, zones, apparitions, objets
      P.drapeau(-19.5, 7, 0);
      P.zone(0, -6, 0, 3.6, false).zone(0, 4, -20.2, 3, true);
      P.apparition(-18.5, 7, -2.5, PI / 2).apparition(-12, 0, -16, PI * 0.75).apparition(-18, 0, 10, PI / 2).apparition(-4, 0, 12, 0).apparition(-6, 4, -20.2, PI / 2).apparition(-9, 0, -4.5, PI);
      P.objet('degats', 0, 7, 0, false).objet('mega', 0, -6, 0, false);
      P.objet('armure', 14, 4, -20.2, true).objet('sante', -9.5, 0, -8.5, true).objet('sante', -20, 0, -14, true).objet('vitesse', -20.5, 0, 19.5, true);
      P.lampe(0, -5, 0, 1, 0.45, 0.12, 14, false).lampe(-19.5, 9, 0, 0.3, 0.6, 1, 8, true).lampe(-12, 3.4, -20.2, 1, 0.7, 0.35, 7, true).lampe(0, 3.4, -20.2, 1, 0.7, 0.35, 7, true);
      P.ambiance = { ciel: 0, soleil: [0.55, 0.62, -0.56], couleurSoleil: [1, 0.82, 0.62] };
      return P;
    },

    // 2. Station en ruine : grand hall à balcons, couloirs, hangars ouverts sur le vide, salles de contrôle.
    station: function () {
      var P = new Plan('station', 46, -30);
      // hall
      P.bloc(-10, -1.2, -10, 10, 0, 10, M_METAL, false);
      P.dalle(-10, -10, 10, -7, 4.5, 0.4, M_GRILLE, true);
      P.dalle(-10, -7, -7, 7, 4.5, 0.4, M_GRILLE, true);
      P.rampe(4.5, -1, 7, 7, -0.5, 4.5, 0, 'z', M_GRILLE, true);
      // murs du hall : porte au sol au nord et au sud, porte au balcon à l'ouest et à l'est
      P.bloc(-11, 0, -11, -3, 9, -10, M_METAL, true).bloc(3, 0, -11, 11, 9, -10, M_METAL, true).bloc(-3, 3.2, -11, 3, 9, -10, M_METAL, true);
      P.bloc(-11, 0, -10, -10, 9, -2.5, M_METAL, true).bloc(-11, 0, 2.5, -10, 9, 10, M_METAL, true).bloc(-11, 0, -2.5, -10, 4.5, 2.5, M_METAL, true).bloc(-11, 7.6, -2.5, -10, 9, 2.5, M_METAL, true);
      // couloir nord (plafond bas, trou dans le sol)
      P.dalle(-3, -19, 3, -10, 0, 0.6, M_METAL, true);
      P.dalle(-3, -26, 3, -16, 0, 0.6, M_METAL, true);
      P.bloc(-4, 0, -26, -3, 4.2, -11, M_ACIER, true).bloc(3, 0, -26, 4, 4.2, -11, M_ACIER, true).bloc(-4, 4.2, -26, 4, 4.7, -11, M_ACIER, true);
      P.bloc(-3, -2, -19.4, 3, -0.6, -16, M_VERRE, true);          // fond vitré du trou (on tombe dans le vide à côté)
      // hangar nord (équipe 0), ouvert sur le vide
      P.bloc(-15, -1.2, -38, 7, 0, -26, M_BETON, true);
      P.bloc(-15, 0, -38, -9, 3, -32, M_METAL, true);
      P.rampe(-9, -36, -3, -33, -0.5, 3, 0, 'x', M_GRILLE, true);
      P.bloc(-15.6, 0, -38, -15, 6, -33.5, M_COQUE, true).bloc(-15, 0, -38.6, 7, 6, -38, M_COQUE, true);   // coque ouest coupée : entrée du tremplin
      P.bloc(-4, 0, -30, -2.6, 1.4, -28.6, M_METAL, true).bloc(1, 0, -35, 3.2, 1.1, -34, M_ACIER, true).bloc(4, 0, -29, 5.4, 2.4, -27.6, M_METAL, true);
      // passerelle ouest (vitrée, sans garde-corps) vers la salle de contrôle
      P.dalle(-18, -2, -11, 2, 4.5, 0.3, M_VERRE, true);
      P.bloc(-31, 0, -9, -18, 4.5, 9, M_METAL, true);
      P.bloc(-31.6, 4.5, -9, -31, 8, 9, M_COQUE, true);
      P.bloc(-31, 4.5, -9.6, -29, 8, -9, M_COQUE, true).bloc(-20, 4.5, -9.6, -18, 8, -9, M_COQUE, true);   // brèche : la salle s'ouvre sur le hangar
      P.bloc(-27, 4.5, -3, -25.6, 5.8, 3, M_ACIER, true).bloc(-22, 4.5, 5, -20.6, 6.6, 6.4, M_METAL, true);
      // tremplins : salle de contrôle → plateforme du hangar ; hall → balcon
      P.tremplin(-28, 4.5, -6.5, -11.5, 3, -34.8, true, 4);
      P.tremplin(-6, 0, 6, -8.5, 4.5, 4, true, 1.5);
      // portails : fond du hangar → balcon du hall d'en face
      P.portail(4.5, 0, -36.5, 8.5, 4.5, -3, PI * 1.5, true);
      // drapeaux, zones, apparitions, objets
      P.drapeau(-6, 0, -32);
      P.zone(0, 0, 0, 4, false).zone(-24, 4.5, 0, 3.5, true);
      P.apparition(-10, 0, -29, PI).apparition(0, 0, -35, PI * 0.9).apparition(-24, 4.5, 5, PI / 2).apparition(-20, 4.5, -6, PI / 2).apparition(-12, 3, -35, PI * 0.6).apparition(0, 0, -22, PI);
      P.objet('mega', 0, 0, 0, false).objet('armure', -29, 4.5, 0, true).objet('sante', 0, 0, -23, true).objet('sante', -12, 0, -28, true);
      P.objet('bouclier', -14.5, 4.5, 0, true).objet('degats', 0, 4.5, -8.5, true);
      P.lampe(0, 8, 0, 1, 0.25, 0.2, 16, false).lampe(0, 3.8, -18, 1, 0.2, 0.15, 7, true).lampe(-24, 7.5, 0, 0.3, 0.8, 1, 10, true).lampe(-4, 5.5, -32, 1, 0.75, 0.4, 12, true);
      P.horsNav(-11.5, -11.5, 11.5, 11.5, 8.5, false).horsNav(-4.5, -26.5, 4.5, -10.5, 4.6, true);
      P.ambiance = { ciel: 1, soleil: [-0.42, 0.55, -0.72], couleurSoleil: [0.85, 0.9, 1] };
      return P;
    },

    // 3. Temple flottant : îles de pierre, ponts, sanctuaire, flèche centrale en gravité faible.
    temple: function () {
      var P = new Plan('temple', 44, -28);
      P.petite = 1;
      P.bloc(-8, -2.5, -8, 8, 0, 8, M_PIERRE, false);              // parvis
      P.bloc(-1.5, 0, -1.5, 1.5, 11, 1.5, M_PIERRE, false);         // flèche
      P.gravite(-8, -2, -8, 8, 40, 8, 0.36, false);
      P.dalle(-6.6, -1.2, -4, 1.2, 6, 0.4, M_OR, true).dalle(-1.2, -6.6, 1.2, -4, 6, 0.4, M_OR, true);
      // île nord (sanctuaire, équipe 0) et pont en pente
      P.bloc(-9, -4, -31, 9, 3, -18, M_PIERRE, true);
      P.rampe(-1.6, -18, 1.6, -8, -1, 3, 0, 'z', M_PIERRE, true);
      P.pilier(-7, -20, 3, 9, 1, M_PIERRE, true).pilier(7, -20, 3, 9, 1, M_PIERRE, true).pilier(-7, -29, 3, 9, 1, M_PIERRE, true).pilier(7, -29, 3, 9, 1, M_PIERRE, true);
      P.dalle(-9, -31, 9, -24, 9.6, 0.6, M_PIERRE, true);
      P.bloc(-4, 3, -24.6, -2.4, 4.4, -23.4, M_PIERRE, true).bloc(2.4, 3, -24.6, 4, 4.4, -23.4, M_PIERRE, true);
      // île ouest (plus basse) et son pont
      P.bloc(-31, -7, -9, -19, -2, 9, M_PIERRE, true);
      P.rampe(-19, -1.6, -8, 1.6, -3, -2, 0, 'x', M_PIERRE, true);
      P.pilier(-27, -5, -2, 1.5, 1.2, M_PIERRE, true).pilier(-23, 4, -2, 0.6, 1.6, M_PIERRE, true).pilier(-28, 5, -2, 2.4, 1, M_PIERRE, true);
      // petites îles des coins (tremplins)
      P.bloc(-22, -4, -22, -16, -1, -16, M_PIERRE, true);
      P.bloc(16, -5, -22, 22, -2, -16, M_PIERRE, true);
      P.tremplin(-27, -2, -6.5, -17.6, -1, -17.6, true, 2.5);   // île ouest → petite île nord-ouest
      P.tremplin(-20.2, -1, -20.2, -5.5, 3, -21, true, 2.5);     // petite île nord-ouest → sanctuaire
      P.tremplin(20.2, -2, -20.2, 6, 3, -21, true, 2.5);         // petite île nord-est → sanctuaire
      P.tremplin(-24, -2, 6.5, -17.6, -2, 17.6, true, 2.5);     // île ouest → petite île sud-ouest
      // portails : arrière du sanctuaire ↔ île ouest d'en face
      P.portail(0, 3, -30, 25, -2, 0, -PI / 2, true);
      // drapeaux, zones, apparitions, objets
      P.drapeau(0, 3, -27.5);
      P.zone(0, 0, 0, 4.2, false).zone(-25, -2, 0, 3.4, true);
      P.apparition(-5, 3, -21, PI).apparition(5, 3, -27, PI).apparition(-25, -2, 4, PI / 2).apparition(-28, -2, -5, PI / 2).apparition(-17.4, -1, -20.6, PI * 0.75).apparition(4, 3, -20, PI);
      P.objet('mega', 0, 11, 0, false).objet('degats', -5.3, 6, 0, true).objet('armure', -25, -2, -7, true).objet('sante', 0, 3, -19.5, true).objet('sante', -20.6, -1, -17.4, true).objet('invisible', 17.6, -2, -17.6, true);
      P.lampe(0, 12, 0, 0.4, 1, 0.8, 16, false).lampe(0, 8, -27, 1, 0.8, 0.45, 9, true).lampe(-25, 1, 0, 0.5, 0.9, 1, 9, true);
      P.horsNav(-9.5, -31.5, 9.5, -19.5, 8.5, true);
      P.ambiance = { ciel: 2, soleil: [0.3, 0.7, 0.65], couleurSoleil: [1, 0.9, 0.75] };
      return P;
    },

    // 4. Anneau de glace : anneau de glace autour d'un lac gelé, tours aux coins, portails qui traversent.
    glace: function () {
      var P = new Plan('glace', 46, -30);
      P.bloc(-34, -5, -34, 34, 0, -24, M_GLACE, true);
      P.bloc(-34, -5, -24, -24, 0, 24, M_GLACE, true);
      P.bloc(-24, -8, -24, 24, -4, 24, M_GLACE, false);             // lac gelé
      P.rampe(-3, -24, 3, -16, -6, 0, -4, 'z', M_GLACE, true);
      P.rampe(-24, -3, -16, 3, -6, 0, -4, 'x', M_GLACE, true);
      // rebords
      P.bloc(-36, -5, -36, 36, 2.2, -34, M_ROCHE, true).bloc(-36, -5, -34, -34, 2.2, 34, M_ROCHE, true);
      // tours des coins : nord-ouest (drapeau 0) haute, nord-est basse
      P.bloc(-34, 0, -34, -26, 6, -26, M_ROCHE, true);
      P.rampe(-26, -33, -12, -29.4, -0.5, 6, 0, 'x', M_GLACE, true);
      P.bloc(26, 0, -34, 34, 3, -26, M_ROCHE, true);
      P.rampe(26, -26, 30, -20, -0.5, 3, 0, 'z', M_GLACE, true);
      // cristaux du lac (abris)
      P.bloc(-2.2, -4, -2.2, 2.2, 1.4, 2.2, M_CRISTAL, false);
      P.pilier(-10, -8, -4, -1.6, 1.6, M_CRISTAL, true).pilier(10, -7, -4, -1, 2.4, M_CRISTAL, true).pilier(-15, 9, -4, -2.4, 1.2, M_CRISTAL, true).pilier(-6, 15, -4, -2.8, 1.4, M_CRISTAL, true);
      P.bloc(-19, -4, -19, -16, -2.6, -16, M_GLACE, true);
      // abris de l'anneau
      P.bloc(-14, 0, -27.5, -12.6, 1.4, -26.1, M_ROCHE, true).bloc(-30, 0, 8, -28.6, 2.2, 9.4, M_ROCHE, true).bloc(-28, 0, -14, -26, 1.1, -12, M_GLACE, true).bloc(6, 0, -30, 7.4, 2.4, -28.6, M_ROCHE, true);
      // tremplins : lac → tour basse ; anneau ouest → tour haute
      P.tremplin(-17.5, -2.6, -17.5, -30, 6, -30, true, 2.5);
      P.tremplin(14, -4, -14, 28, 3, -28, true, 2.5);
      P.tremplin(-29, 0, -18, -29, 6, -29, true, 2);
      P.tremplin(0, -4, -6.5, 0, 1.4, -0.7, true, 2);            // lac → sommet du grand cristal
      // portails qui traversent le lac
      P.portail(-8, 0, -27, 18, 0, 27.5, PI / 2, true);
      P.portail(-30, 0, 14, 29, 0, -16, -PI / 2, true);
      // drapeaux, zones, apparitions, objets
      P.drapeau(-30, 6, -30);
      P.zone(0, -4, 0, 4.2, false).zone(30, 3, -30, 3.2, true);
      P.apparition(-30, 6, -27.5, PI * 0.75).apparition(-20, 0, -29, PI / 2).apparition(-29, 0, -6, PI / 2).apparition(-32, 0, 22, PI / 2).apparition(-8, 0, -29, PI).apparition(-12, -4, -10, PI * 0.75);
      P.objet('mega', 0, 1.4, 0, false).objet('armure', 29, 3, -32, true).objet('sante', -29, 0, 0, true).objet('sante', 0, 0, -29, true).objet('degats', -8, -4, -14, true).objet('vitesse', -31.5, 0, 18, true);
      P.lampe(0, 3, 0, 0.45, 0.85, 1, 18, false).lampe(-30, 9, -30, 0.4, 0.7, 1, 9, true).lampe(30, 5, -30, 1, 0.55, 0.3, 8, true);
      P.ambiance = { ciel: 3, soleil: [0.62, 0.45, 0.64], couleurSoleil: [0.85, 0.92, 1] };
      return P;
    },

    // 5. Vaisseau éventré : deux moitiés de coque, ponts intérieurs, brèche en gravité faible pleine de débris.
    epave: function () {
      var P = new Plan('epave', 52, -34);
      // moitié nord : pont principal, coque, galeries hautes, passerelle du drapeau
      P.bloc(-12, -2, -44, 12, 0, -10, M_COQUE, true);
      P.bloc(-13.5, -2, -44, -12, 11, -12, M_COQUE, true);
      P.bloc(-13.5, -2, -46, 13.5, 11, -44, M_COQUE, true);
      P.dalle(-12, -40, -4, -14, 5, 0.5, M_GRILLE, true);
      P.dalle(-4, -44, 4, -40, 5, 0.5, M_GRILLE, true);
      P.rampe(-2, -40, 2, -29, -0.5, 5, 0, 'z', M_METAL, true);
      P.dalle(-13.5, -44, 13.5, -24, 11.6, 0.6, M_COQUE, true);
      P.pilier(-8, -24, 0, 4.5, 0.8, M_ACIER, true).pilier(-8, -34, 0, 4.5, 0.8, M_ACIER, true);
      P.bloc(-11, 0, -20, -9, 1.6, -18, M_METAL, true).bloc(5, 0, -26, 7.2, 1.2, -24.6, M_ACIER, true).bloc(-3, 0, -17, -1.6, 2.2, -15.6, M_METAL, true).bloc(8, 0, -16, 11, 1.1, -15, M_ACIER, true);
      P.bloc(-11, 0, -43, -6, 3, -41, M_METAL, true);               // machines
      // brèche : débris en gravité faible
      P.gravite(-24, -12, -10, 24, 30, 10, 0.3, false);
      P.bloc(-3, 1.6, -2.4, 3, 2.4, 2.4, M_COQUE, false);
      P.bloc(-11, -1, -6, -6, 0, -2, M_COQUE, true).bloc(6, 3, -7, 10, 3.6, -4, M_ACIER, true).bloc(-9, 5.5, 3, -5, 6.1, 6, M_METAL, true).bloc(-1, -2, -9, 2, -1.2, -6.5, M_COQUE, true);
      P.tremplin(-9, 0, -13, -8.5, 0, -4, true, 2);
      // longeron de la quille, resté entier le long de la brèche : on passe d'une moitié à l'autre à pied,
      // à l'abri de quelques tôles (sinon toute la partie se joue en flottant au milieu des débris)
      P.dalle(-12, -10, -10, 10, 0, 0.5, M_ACIER, true);
      P.bloc(-12, 0, -3, -11.6, 1.3, 1, M_COQUE, true).bloc(-10.4, 0, 4, -10, 1.1, 7, M_COQUE, true);
      // portail : bout de la galerie est → débris du centre
      P.portail(-10, 5, -38, 0, 2.4, 2.2, PI / 2, true);
      // drapeaux, zones, apparitions, objets
      P.drapeau(0, 5, -42);
      P.zone(0, 2.4, 0, 3.2, false).zone(0, 0, -22, 3.8, true);
      P.apparition(-7, 0, -38, PI).apparition(7, 0, -30, PI).apparition(-8, 5, -20, PI).apparition(-6, 5, -30, PI).apparition(0, 0, -14, PI).apparition(-6, 0, -26, PI * 0.8);
      P.objet('degats', 0, 2.4, 0, false).objet('armure', -8, 5, -37, true).objet('mega', 8, 3.6, -5.5, true).objet('sante', 9, 0, -22, true).objet('sante', -10.5, 0, -15.5, true).objet('bouclier', 0, 5, -43, true);
      P.lampe(0, 9, -30, 1, 0.3, 0.2, 14, true).lampe(0, 4, 0, 0.5, 0.8, 1, 12, false).lampe(-8, 4.5, -42, 1, 0.65, 0.3, 8, true);
      P.horsNav(-14, -46.5, 14, -11.5, 10.5, true);
      P.ambiance = { ciel: 4, soleil: [-0.6, 0.4, 0.69], couleurSoleil: [1, 0.75, 0.6] };
      return P;
    },

    // 6. Géante gazeuse : plateformes minières, bras, tours de raffinage, nacelles suspendues.
    geante: function () {
      var P = new Plan('geante', 54, -36);
      P.bloc(-10, -2, -10, 10, 0, 10, M_ACIER, false);
      P.bloc(-3, 0, -3, 3, 4, 3, M_ENERGIE, false);                // réacteur
      P.dalle(-2, -22, 2, -10, 0, 0.8, M_GRILLE, true);
      P.rampe(-22, -2, -10, 2, -5, -4, 0, 'x', M_GRILLE, true);
      // plateforme nord (drapeau 0) et sa tour
      P.bloc(-12, -2, -36, 12, 0, -22, M_ACIER, true);
      P.bloc(-12, 0, -36, -4, 12, -28, M_METAL, true);
      P.bloc(-13, 0, -37, 13, 1.2, -36, M_METAL, true);
      P.bloc(2, 0, -27, 3.4, 1.6, -25.6, M_METAL, true).bloc(6, 0, -33, 9, 1.2, -32, M_ACIER, true).bloc(-2, 0, -31, -0.6, 2.4, -29.6, M_METAL, true);
      // plateforme ouest (plus basse)
      P.bloc(-36, -7, -12, -22, -4, 12, M_ACIER, true);
      P.bloc(-36, -4, -12, -30, 2, -6, M_METAL, true);
      P.bloc(-27, -4, 4, -25.6, -2.6, 5.4, M_METAL, true).bloc(-33, -4, 7, -31, -3, 10, M_ACIER, true);
      // nacelles suspendues (diagonales)
      P.bloc(21, 2, -27, 27, 4, -21, M_METAL, true);
      P.bloc(-27, 2, -27, -21, 4, -21, M_METAL, true);
      // tremplins
      P.tremplin(-8, 0, -24, -8, 12, -30, true, 2);
      P.tremplin(9, 0, -24.5, 23, 4, -23, true, 2.5);
      P.tremplin(-24.5, -4, -9, -24, 4, -24, true, 2.5);
      P.tremplin(-33, -4, -3, -33, 2, -9, true, 1.5);
      // portails : sommet de la tour ↔ plateforme ouest d'en face
      P.portail(-5.2, 12, -29.2, 28, -4, -3, -PI / 2, true);
      P.portail(-24, 4, -26, 7, 0, 7, PI * 1.25, true);
      P.portail(26, 4, -21.5, -30, -4, -2, PI / 2, true);        // nacelle nord-est → plateforme ouest
      P.tremplin(0, 0, -6.5, 0, 4, -0.8, true, 2);               // centre → sommet du réacteur
      // drapeaux, zones, apparitions, objets
      P.drapeau(0, 0, -33);
      P.zone(0, 0, 0, 5.5, false).zone(24, 4, -24, 3, true);
      P.apparition(-6, 0, -25, PI).apparition(8, 0, -34, PI).apparition(-29, -4, 0, PI / 2).apparition(-26, -4, 9, PI / 2).apparition(-24, 4, -24, PI * 0.75).apparition(0, 0, -16, PI);
      P.objet('mega', -8, 12, -32, true).objet('armure', -33, 2, -9, true).objet('sante', 0, 0, -20, true).objet('sante', -28, -4, 6, true).objet('degats', 24, 4, -24, true).objet('invisible', 0, 4, 0, false);
      P.lampe(0, 6, 0, 0.35, 1, 0.75, 16, false).lampe(-8, 14, -32, 1, 0.5, 0.2, 10, true).lampe(-33, 4, -9, 0.4, 0.75, 1, 9, true);
      P.ambiance = { ciel: 5, soleil: [0.5, 0.35, -0.79], couleurSoleil: [1, 0.85, 0.7] };
      return P;
    }
  };
  var NOMS_ARENES = ['forge', 'station', 'temple', 'glace', 'epave', 'geante'];

  // Arène bâtie (cache, hors de l'état) : solides, grille, tremplins calculés, listes par équipe.
  var ARENES = {};
  function arene(id) {
    if (ARENES[id]) return ARENES[id];
    var P = (DEFS[id] || DEFS.forge)();
    var A = {
      id: P.id, petite: !!P.petite, borne: P.borne, vide: P.vide, S: P.S, teles: P.teles, grav: P.grav,
      app: P.app, obj: P.obj, drap: P.drap, zones: P.zones, lum: P.lum, ambiance: P.ambiance, pads: [], hn: P.hn,
      asc: P.asc, portes: P.portes, dangers: P.dangers, mouvant: P.mouvant | 0,
      vues: P.vues || null      // vues des photos de contrôle (outils/vues.mjs), sans effet sur le jeu
    };
    batirGrille(A);
    // vitesse la plus forte qu'un corps peut prendre (contrôle des positions envoyées) : course, tremplins, recul
    A.vmax = R.vitesseMaxPlausible;
    for (var i = 0; i < P.padsBruts.length; i++) {
      var pd = lancerTremplin(A, P.padsBruts[i]);
      A.pads.push(pd);
      var vp = F.sqrt(pd.vx * pd.vx + pd.vy * pd.vy + pd.vz * pd.vz) + 6;
      if (vp > A.vmax) A.vmax = vp;
    }
    if (A.asc.length && R.ascenseur + R.ascenseurSortie + 6 > A.vmax) A.vmax = R.ascenseur + R.ascenseurSortie + 6;
    A.appE = [[], []];
    for (i = 0; i < A.app.length; i++) A.appE[A.app[i].e].push(i);
    ARENES[id] = A;
    return A;
  }
