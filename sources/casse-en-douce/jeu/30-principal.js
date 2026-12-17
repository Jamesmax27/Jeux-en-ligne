
  // ==========================================================================
  // PARTIE (moteur temps réel du site), début et fin de mission, menus, boucle d'affichage.
  // ==========================================================================
  var tempsJeu = 0, decor = null, palier = 0, lent = 0, apercu = 0, affiche = false;

  function graineNeuve() { return (Math.floor(Math.random() * 4294967296) >>> 0) || 1; }
  function configSolo(lieu, contrat, graine) { return TR.configMode(SIM, { mode: 'coop', carte: lieu, niveau: contrat }, 1, graine); }

  function surEvenement(e) {
    if (e.type === 'recherche') {
      var n = e.n || 1;
      $('trJoueurs').textContent = T('tr.joueurs', { n: n, max: e.max || 4 });
      $('trCompte').textContent = recherche.salon ? T('tr.attenteSalon') : T('tr.compte', { n: Math.ceil(e.reste / 1000) });
      montrer('trLancer', n >= 2);
      $('trLancer').textContent = T('tr.lancer', { n: n });
    } else if (e.type === 'connexion') { $('trCompte').textContent = T('tr.connexion'); montrer('trLancer', false); }
    else if (e.type === 'debut') {
      if (apercu || affiche) return; // scène posée : scenePosee prépare elle-même la mission (sinon la caméra serait remise face au plan)
      if (e.mode === 'local' && (e.raison === 'personne' || e.raison === 'seul' || e.raison === 'reseau' || e.raison === 'connexion')) message(T('tr.personne'), 'jaune', 4000);
      entrerMission(e.mode !== 'local');
    } else if (e.type === 'salon') {
      if (e.raison === 'pris' && recherche.creer) lancerRecherche(true, null, true);                  // code déjà pris : on en tire un autre
      else { aller('code'); saisie = ''; peindreSaisie(); $('trCodeMessage').textContent = T('tr.codeInconnu'); }
    } else if (e.type === 'fin') finMission(e.resultat);
    else if (e.type === 'controle') { if (mission && e.camp !== mission.moi) message(T(e.niveau ? 'msg.parti' : 'msg.revenu', { nom: nomJoueur(e.camp, mission.moi) }), 'jaune'); }
    else if (e.type === 'reseau') {
      if (e.ok) montrer('reseau', false);
      else { montrer('reseau', true); $('reseau').textContent = T(e.qui === 'moi' ? (e.fin ? 'reseau.fin' : 'reseau.moi') : 'reseau.autre'); }
    } else if (e.type === 'info') {
      if (e.code === 'coupe') { message(T('reseau.coupe'), 'jaune', 5000); if (mission) mission.enLigne = false; }
      else if (e.code === 'reconnecte') { message(T('reseau.retour'), 'vert'); montrer('reseau', false); if (mission) mission.enLigne = true; }
    }
  }

  // --- en ligne : partie rapide, partie privée par code ---
  var recherche = { salon: null, creer: false }, saisie = '';
  function ouvrirLigne() {
    $('trLieu').textContent = T('tr.lieu', { lieu: T('lieu.' + P.lieu), contrat: T('contrat.' + P.contrat) });
    aller('ligne');
  }
  function lancerRecherche(creer, code, silencieux) {
    recherche.creer = !!creer;
    recherche.salon = creer ? TR.codeSalon() : code || null;
    var graine = graineNeuve();
    var choix = { mode: 'coop', carte: recherche.salon && !creer ? '*' : P.lieu, niveau: P.contrat };
    if (recherche.salon) { choix.salon = recherche.salon; if (creer) choix.creer = 1; }
    aller('salon');
    $('salonTitre').textContent = T(recherche.salon ? (creer ? 'tr.salonCree' : 'tr.salonRejoint') : 'tr.recherche');
    montrer('trCode', !!recherche.salon); montrer('trCodeAide', !!recherche.salon && creer);
    $('trCode').textContent = recherche.salon || '';
    $('trJoueurs').textContent = T('tr.joueurs', { n: 1, max: 4 });
    $('trCompte').textContent = '';
    montrer('trLancer', false);
    void silencieux;
    partie.chercher({ config: choix, repli: { graine: graine, config: configSolo(P.lieu, P.contrat, graine), camp: 0 } });
  }
  function peindreSaisie() { $('trSaisie').textContent = (saisie + '····').slice(0, 4); }
  function taperCode(c) {
    if (TR.ALPHABET_SALON.indexOf(c) < 0 || saisie.length >= 4) return;
    SON.jouer('clic');
    saisie += c; peindreSaisie(); $('trCodeMessage').textContent = '';
    if (saisie.length === 4) { var code = saisie; saisie = ''; lancerRecherche(false, code); }
  }
  (function () {
    var pave = $('trPave');
    TR.ALPHABET_SALON.split('').forEach(function (c) {
      var b = document.createElement('button');
      b.textContent = c; b.setAttribute('data-touche', c);
      b.addEventListener('click', function () { taperCode(c); });
      pave.appendChild(b);
    });
  })();

  // --- début d'une mission ---
  function demarrerSolo() {
    var graine = graineNeuve();
    partie.local({ graine: graine, config: configSolo(P.lieu, P.contrat, graine), camp: 0 });
  }
  function entrerMission(enLigne) {
    var etat = partie.etat, lieu = TOUS[etat.lieu];
    aller('chargement');
    $('chargeTexte').textContent = T('charge.texte', { lieu: T('lieu.' + lieu) });
    if (!enLigne) partie.pause(true);
    var jeton = {};
    entrerMission.jeton = jeton;
    setTimeout(function () {
      if (entrerMission.jeton !== jeton || !partie.etat) return;
      preparerMission(lieu, enLigne);
      if (!enLigne) partie.pause(false);
      aller('mission');
      hudVisible();
      SON.ambiance({ dehors: true, tension: 0, actif: true });
    }, 60);
  }
  function mondeDe(lieu) {
    // un seul lieu gardé en mémoire graphique à la fois
    if (decor && decor.lieu === lieu) return decor;
    if (decor) { decor.scene.liberer(); decor.monde.liberer(); decor = null; }
    if (!allumerMoteur()) throw new Error('affichage 3D indisponible');
    var N = O.lieuBati(lieu), monde = window.CED_MONDE.creer(moteur, N, SIM);
    decor = { lieu: lieu, N: N, monde: monde, scene: window.CED_SCENE.creer(moteur, monde, N, SIM), etat: null };
    return decor;
  }
  function preparerMission(lieu, enLigne) {
    var dcr = mondeDe(lieu), N = dcr.N, etat = partie.etat, moi = partie.camp, v = etat.vo[moi], i;
    dcr.scene.oublier();
    var boites = {};
    for (i = 0; i < N.boites.length; i++) {
      var B = N.boites[i];
      for (var z = Math.floor(B.y0 - 0.7); z <= Math.floor(B.y1 + 0.7); z++) for (var x = Math.floor(B.x0 - 0.7); x <= Math.floor(B.x1 + 0.7); x++) {
        if (x < 0 || z < 0 || x >= N.W || z >= N.H) continue;
        var cle = B.e * N.n + z * N.W + x;
        (boites[cle] = boites[cle] || []).push(i);
      }
    }
    mission = {
      lieu: lieu, N: N, monde: dcr.monde, scene: dcr.scene, moi: moi, enLigne: enLigne, boites: boites, fini: false, resultat: null,
      evT: etat.t, evN: 0, cible: null, astuce: null,
      J: { x: v.x, z: v.y, e: v.e, h: 0, lacet: v.a + Math.PI / 2, tangage: 0, accroupi: false, course: false, lampe: false, hOeil: 1.62, bob: 0, tPas: 0, tp: v.tp, tEnvoi: -9, dernier: null, ecart: 0, vitesse: 0 },
    };
    for (i = 0; i < etat.ev.length; i++) if (etat.ev[i][0] === etat.t) mission.evN++;
    // face au lieu : on regarde vers le centre du plan
    mission.J.lacet = Math.atan2(N.W / 2 - v.x, -(N.H / 2 - v.y));
    $('tAccroupi').classList.remove('actif'); $('tCourse').classList.remove('actif'); $('tLampe').classList.remove('actif');
    montrer('astuce', false); montrer('reseau', false); montrer('cache', false);
    $('messages').textContent = '';
    partie.ordre([D.O.EQUIPER, P.rang, P.tenue]);
    setTimeout(function () { if (mission && !mission.equipe) partie.ordre([D.O.EQUIPER, P.rang, P.tenue]); }, 600);
    message(T('lieu.' + lieu) + ' · ' + T('contrat.' + etat.niv), 'or', 3500);
    if (etat.nj > 1) message(T('msg.equipe', { n: etat.nj }), 'vert', 3500);
  }

  // --- fin de mission : récompenses, bilan ---
  function finMission(r) {
    if (!mission || mission.fini) return;
    mission.fini = true; mission.resultat = r;
    var moi = mission.moi, lieu = mission.lieu, niv = r.niv, part = r.reussi ? (r.scores[moi] || 0) : 0, S = P.stats;
    var avant = etoilesDe(lieu, niv), dejaFait = contratFait(lieu, niv);
    if (!apercu) {
      S.missions++;
      if (r.alarme) S.alarmes++;
      if (partie.etat.vo[moi].st === 2) S.attrape++;
      if (r.reussi) {
        S.reussies++; P.argent += part; S.butin += part; S.objets += r.objets; if (part > S.record) S.record = part; if (r.etoiles === 7) S.parfaits++;
        if (!P.et[lieu]) P.et[lieu] = [0, 0, 0];
        P.et[lieu][niv - 1] |= r.etoiles;
        P.fait[lieu] = (P.fait[lieu] | 0) | (1 << (niv - 1));
      }
      sauver();
      if (window.FMG) window.FMG.reportEnd({ completed: !!r.reussi, level: LIEUX.indexOf(lieu) * 3 + niv });
      if (r.reussi && toutFait()) { if (window.FMG) window.FMG.reportComplete({ stars: etoilesTotal(), maxStars: etoilesMax() }); }
    }
    SON.silence();
    setTimeout(function () {
      if (!mission || mission.resultat !== r) return;
      SON.jouer(r.reussi ? 'reussi' : 'rate');
      var titre = $('bilanTitre');
      titre.textContent = T(r.reussi ? 'bilan.reussi' : 'bilan.rate');
      titre.className = 'gros' + (r.reussi ? '' : ' rate');
      $('bilanRaison').textContent = T('bilan.raison.' + r.raison + (r.reussi ? '' : 'Rate'));
      var spans = $('bilanEtoiles').children;
      for (var i = 0; i < 3; i++) (function (i) {
        spans[i].className = '';
        if (r.etoiles & (1 << i)) setTimeout(function () { spans[i].className = 'oui'; SON.jouer('etoile', { ton: 1 + i * 0.25 }); }, 500 + i * 450);
      })(i);
      peindreObjectifs($('bilanObjectifs'), lieu, niv, r.joueurs, r.etoiles);
      var ch = $('bilanChiffres');
      ch.textContent = '';
      [['bilan.butin', pieces(r.butin)], r.joueurs > 1 ? ['bilan.joueurs', String(r.joueurs)] : null, ['bilan.part', pieces(part)], ['bilan.objets', String(r.objets)], ['bilan.duree', temps(r.duree / 20)], ['bilan.argent', pieces(P.argent)]].forEach(function (q) {
        if (!q) return;
        var a = document.createElement('span'); a.textContent = T(q[0]);
        var b = document.createElement('span'); b.textContent = q[1];
        ch.appendChild(a); ch.appendChild(b);
      });
      var nouveau = '';
      if (r.reussi && !dejaFait && niv < 3) nouveau = T('bilan.contratOuvert', { nom: T('contrat.' + (niv + 1)) });
      else if (r.reussi && bits(r.etoiles | avant) > bits(avant)) nouveau = T('bilan.etoilesGagnees', { n: bits(r.etoiles | avant) - bits(avant) });
      if (P.rang < 10 && P.argent >= prixRang(P.rang + 1)) nouveau = T('bilan.rangPossible', { nom: T('rang.' + (P.rang + 1)) });
      if (!r.reussi) nouveau = T('bilan.rienPerdu');
      $('bilanNouveau').textContent = nouveau;
      montrer('bilanRejouer', !mission.enLigne);
      aller('bilan');
    }, apercu ? 99999999 : 1300);
  }
  function quitterMission() {
    if (partie) partie.quitter();
    mission = null;
    montrer('hud', false); montrer('tactile', false);
    $('messages').textContent = '';
  }

  // --- pause ---
  function ouvrirPause() {
    if (!mission || ecran !== 'mission') return;
    if (!mission.enLigne) partie.pause(true);
    montrer('pauseEnLigne', mission.enLigne);
    montrer('b-recommencer', !mission.enLigne);
    aller('pause');
    if (!mission.enLigne) SON.silence();
  }
  function fermerPause() {
    if (!mission) return;
    aller('mission');
    hudVisible();
    if (!mission.enLigne) partie.pause(false);
    SON.ambiance({ dehors: true, tension: 0, actif: true });
  }

  // --- qualité d'affichage ---
  // Paliers, du plus beau au plus rapide : [niveau du moteur, lissage des bords (4 : matériel), lumières mobiles, finesse de l'image].
  // Un ordinateur part du premier, un téléphone du troisième ; une image trop lente fait descendre d'un palier. Option « Qualité : basse » : niveau 0.
  var PALIERS = [[2, 4, 6, 1], [2, 0, 6, 1], [1, 0, 5, 1], [1, 0, 4, 0.8], [1, 0, 3, 0.65], [0, 0, 3, 0.75], [0, 0, 2, 0.55]];
  function doigt() { return !document.body.classList.contains('souris'); }
  function premierPalier() { return !P.op.qualite ? 5 : doigt() && !affiche && !apercu ? 2 : 0; }
  function appliquerQualite() {
    if (!moteur) return;
    palier = Math.max(palier, premierPalier());
    var q = PALIERS[palier];
    moteur.qualite(q[0]); moteur.lissage = q[1]; moteur.lumMax = q[2];
    redimensionner();
  }
  function redimensionner() {
    if (!moteur) return;
    moteur.taille(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio || 1, P.op.qualite ? (doigt() ? 1.5 : 2) : 1) * (P.op.qualite ? PALIERS[palier][3] : 1));
  }
  // Le moteur (programmes de la carte graphique, matières, images peintes) se prépare en une seconde environ : jamais avant que l'écran titre soit affiché.
  function allumerMoteur() {
    if (moteur) return true;
    moteur = window.CED_GL.creer($('vue'), { capture: !!(window.JEL_AFFICHE || window.JEL_APERCU), qualite: PALIERS[Math.max(palier, premierPalier())][0] });
    if (!moteur) { ECRANS.forEach(function (e) { montrer(e, false); }); montrer('hud', false); montrer('sansGl', true); return false; }
    appliquerQualite();
    return true;
  }
  window.addEventListener('resize', redimensionner);

  // --- boucle d'affichage ---
  var dernierTs = 0;
  function fovPour() { var a = window.innerWidth / Math.max(1, window.innerHeight); return a >= 1 ? 1.12 : Math.min(1.6, 1.12 + (1 - a) * 0.75); }
  function boucle(ts) {
    requestAnimationFrame(boucle);
    var dt = Math.min(0.05, (ts - dernierTs) / 1000 || 0.016);
    dernierTs = ts;
    if (moteur && moteur.aRefaire) { // carte graphique perdue puis rendue : tout est à refaire
      var dl = decor && decor.lieu; moteur = null; decor = null;
      if (mission) { var m2 = mondeDe(mission.lieu); mission.monde = m2.monde; mission.scene = m2.scene; } else if (dl) preparerDecor(dl);
    }
    if (!moteur || moteur.perdu) return;
    tempsJeu += dt;
    // image trop lente : on dessine moins de points
    if (!affiche && !apercu) { lent = dt > (palier < 2 ? 0.03 : 0.04) ? lent + dt : Math.max(0, lent - dt * 0.5); if (lent > 2 && palier < PALIERS.length - 1) { palier++; lent = 0; appliquerQualite(); } }
    if (mission && partie.etat && (ecran === 'mission' || ecran === 'pause' || ecran === 'options' || ecran === 'bilan')) {
      if (ecran === 'mission') {
        if (!mission.fini) {
          majJoueur(dt);
          mission.cible = chercherCible();
          if (IN.action1) agir(mission.cible ? mission.cible.a1 : (partie.etat.vo[mission.moi].ac ? [1, 0] : null));
          if (IN.action2 && mission.cible && mission.cible.a2) agir(mission.cible.a2);
          traiterEvenements();
          if (!apercu) conseils(dt);
          var e = partie.etat, v = e.vo[mission.moi], k = mission.N.piece[mission.J.e * mission.N.n + Math.floor(mission.J.z) * mission.N.W + Math.floor(mission.J.x)];
          if (!apercu) SON.ambiance({ dehors: k < 0 || mission.N.pieces[k].ext, tension: e.al === 2 ? 2 : (e.so > 0 || v.vu > R.seuilSoupcon ? 1 : 0), actif: true });
          if (v.eq) mission.equipe = true;
        }
        IN.action1 = false; IN.action2 = false;
        majHud(dt);
        dessinerCarte(dt);
      }
      dessinerMission(dt);
      dessinerCalque();
    } else if (decor && decor.etat) { dessinerDecor(dt); dessinerCalque(); }
    else { dessinerCalque(); }
  }
  var VUE = { e: 0, x: 0, z: 0, y: 0, h: 0, t: 0, dt: 0, alpha: 1 }, P5c = [0, 0, 0, 0, 0];
  function dessinerMission(dt) {
    var J = mission.J, etat = partie.etat, v = etat.vo[mission.moi], N = mission.N;
    var x = J.x, z = J.z, e = J.e, y = e * HE + J.h + J.hOeil + (J.vitesse > 0.3 ? Math.sin(J.bob) * 0.022 : 0), lacet = J.lacet, tangage = J.tangage, moi = mission.moi;
    if (v.st === 3) {
      // sorti : on suit un coéquipier encore dedans, de derrière
      for (var c = 0; c < etat.vo.length; c++) {
        var w = etat.vo[c];
        if (c === moi || w.ab || (w.st !== 0 && w.st !== 2)) continue;
        var pp = mission.scene.pos('vo', c, partie.alpha(), P5c);
        if (!pp) continue;
        x = pp[0] - Math.cos(pp[3]) * 2.2; z = pp[1] - Math.sin(pp[3]) * 2.2; e = pp[2]; y = e * HE + pp[4] + 2.3; lacet = pp[3] + Math.PI / 2; tangage = -0.4; moi = -1;
        if (!O.sansMur(N, e, pp[0], pp[1], x, z, etat)) { x = pp[0]; z = pp[1]; y = e * HE + pp[4] + 2.5; tangage = -1.2; }
        break;
      }
    }
    var k = N.piece[e * N.n + Math.min(N.H - 1, Math.max(0, Math.floor(z))) * N.W + Math.min(N.W - 1, Math.max(0, Math.floor(x)))], dehors = k < 0 || N.pieces[k].ext;
    VUE.e = e; VUE.x = x; VUE.z = z; VUE.y = y; VUE.h = J.h; VUE.t = tempsJeu; VUE.dt = dt; VUE.alpha = partie.alpha();
    moteur.debut({ x: x, y: y, z: z, lacet: lacet, tangage: tangage, fov: fovPour(), temps: tempsJeu, brume: [0.004, 0.006, 0.015], densite: dehors ? 0.011 : 0.02, alerte: etat.al === 2 ? 0.5 + 0.5 * Math.sin(tempsJeu * 7) : 0 });
    mission.monde.situer(VUE);
    mission.scene.lumieres(etat, VUE, { moi: moi, lampe: J.lampe && v.st === 0, lacet: lacet, tangage: tangage });
    mission.monde.dessinerFixe(etat, VUE);
    var cb = mission.cible, cibleScene = cb && !mission.fini ? { genre: cb.genre === 'cont' ? 'cont' : cb.genre, i: cb.i } : null;
    mission.scene.dessiner(etat, VUE, { moi: moi, cible: cibleScene, lacet: lacet, tangage: tangage, fov: fovPour() });
    mission.monde.dessinerVerre();
    moteur.fin();
  }
  // Fond des menus : le lieu choisi, vu d'en haut, la caméra tourne lentement autour.
  function dessinerDecor(dt) {
    var N = decor.N, a = tempsJeu * 0.045 + 0.9, cx = N.W / 2, cz = N.H / 2, r = Math.max(N.W, N.H) * 0.52 + 6;
    var x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = N.sol * HE + 10 + N.E * 1.2;
    VUE.e = N.sol; VUE.x = x; VUE.z = z; VUE.y = y; VUE.h = 0; VUE.t = tempsJeu; VUE.dt = dt; VUE.alpha = 1;
    moteur.debut({ x: x, y: y, z: z, lacet: Math.atan2(-Math.cos(a), Math.sin(a)), tangage: -0.34, fov: fovPour(), temps: tempsJeu, brume: [0.004, 0.006, 0.015], densite: 0.006 });
    decor.monde.situer(VUE);
    VUE.dehors = true;
    decor.scene.lumieres(decor.etat, VUE, { moi: -1, lampe: false, lacet: 0, tangage: 0 });
    decor.monde.dessinerFixe(decor.etat, VUE);
    decor.scene.dessiner(decor.etat, VUE, { moi: -1 });
    decor.monde.dessinerVerre();
    moteur.fin();
  }
  function preparerDecor(lieu) {
    var d = mondeDe(lieu);
    if (!d.etat || d.etatLieu !== lieu) {
      var s = new TR.Simulation(SIM, 20261128, configSolo(lieu, 2, 20261128));
      for (var i = 0; i < 200; i++) s.avancer([]);
      // quelques fenêtres éclairées : le lieu a l'air habité
      for (var k = 0; k < s.etat.pi.length; k++) if (!d.N.pieces[k].ext && (k * 7) % 3 === 0) s.etat.pi[k] = 2;
      d.etat = s.etat; d.etatLieu = lieu;
      d.scene.oublier();
    }
  }

  // --- boutons des menus ---
  function clic(id, f) { $(id).addEventListener('click', function () { SON.demarrer(); SON.jouer('clic'); f(); }); }
  clic('bJouer', function () {
    window.JEL_SAVE.reprise({
      jeu: JEU,
      onContinuer: function (d) { chargerProgression(d); carriere = true; peindreOptions(); peindreRepaire(); aller('repaire'); },
      onNouvelle: function () { chargerProgression({ ced: { op: P.op, vus: {} } }); carriere = true; sauver(); peindreRepaire(); aller('repaire'); },
      // sauvegarde effacée : on reste à l'écran titre, sans rien réécrire avant le prochain « Jouer »
      onEffacer: function () { carriere = false; chargerProgression({ ced: { op: P.op, vus: {} } }); aller('titre'); },
    });
  });
  clic('bEnLigne', function () { if (!carriere) { chargerProgression(SAVE.existe(JEU) ? SAVE.load(JEU) : null); carriere = true; } ouvrirLigne(); });
  clic('bSon', function () { P.op.son = !P.op.son; peindreOptions(); sauver(); });
  clic('bOptions', function () { retourOptions = 'titre'; peindreOptions(); aller('options'); });
  clic('repRetour', function () { sauver(); aller('titre'); });
  ['Casses', 'Rangs', 'Carnet'].forEach(function (o) { clic('ong' + o, function () { onglet = o; peindreRepaire(); }); });
  clic('repCommencer', function () {
    sauver();
    var info = D.INFOS_LIEUX[P.lieu];
    $('briefNom').textContent = T('lieu.' + P.lieu);
    $('briefContrat').textContent = T('contrat.' + P.contrat) + ' · ' + T('brief.rang', { nom: T('rang.' + P.rang) });
    $('briefTexte').textContent = T('lieu.' + P.lieu + '.conseil');
    peindreObjectifs($('briefObjectifs'), P.lieu, P.contrat, 1, etoilesDe(P.lieu, P.contrat));
    $('briefTouches').textContent = T('brief.aide');
    void info;
    aller('brief');
  });
  clic('briefGo', function () { demarrerSolo(); });
  clic('repEnLigne', ouvrirLigne);
  clic('trRetour', function () { aller(carriere && retourLigne === 'repaire' ? 'repaire' : 'titre'); });
  var retourLigne = 'titre';
  $('repEnLigne').addEventListener('click', function () { retourLigne = 'repaire'; });
  $('bEnLigne').addEventListener('click', function () { retourLigne = 'titre'; });
  document.querySelectorAll('[data-tr="rapide"]').forEach(function (b) { b.addEventListener('click', function () { SON.demarrer(); lancerRecherche(false, null); }); });
  document.querySelectorAll('[data-tr="creer"]').forEach(function (b) { b.addEventListener('click', function () { SON.demarrer(); lancerRecherche(true, null); }); });
  document.querySelectorAll('[data-tr="rejoindre"]').forEach(function (b) { b.addEventListener('click', function () { SON.demarrer(); saisie = ''; peindreSaisie(); $('trCodeMessage').textContent = ''; aller('code'); }); });
  document.querySelectorAll('[data-tr="robot"]').forEach(function (b) { b.addEventListener('click', function () { SON.demarrer(); partie.jouerRobot(); }); });
  clic('trLancer', function () { partie.lancer(); });
  clic('trAnnuler', function () { partie.quitter(); aller('ligne'); });
  clic('trEffacer', function () { saisie = saisie.slice(0, -1); peindreSaisie(); });
  clic('trCodeRetour', function () { aller('ligne'); });
  clic('b-pause', ouvrirPause);
  clic('b-reprendre', fermerPause);
  clic('b-recommencer', function () { quitterMission(); demarrerSolo(); });
  clic('b-options', function () { retourOptions = 'pause'; peindreOptions(); aller('options'); });
  clic('b-accueil', function () { quitterMission(); sauver(); preparerDecor(P.lieu); aller('titre'); });
  clic('optRetour', function () { sauver(); aller(retourOptions); });
  clic('optSon', function () { P.op.son = !P.op.son; peindreOptions(); });
  clic('optMusique', function () { P.op.musique = !P.op.musique; peindreOptions(); });
  clic('optQualite', function () { P.op.qualite = P.op.qualite ? 0 : 1; palier = 0; peindreOptions(); });
  clic('optSens', function () { P.op.sens = P.op.sens >= 10 ? 1 : P.op.sens + 1; peindreOptions(); });
  clic('optInverse', function () { P.op.inverse = !P.op.inverse; peindreOptions(); });
  clic('optCarte', function () { P.op.carte = !P.op.carte; peindreOptions(); });
  clic('bilanSuite', function () { quitterMission(); preparerDecor(P.lieu); peindreRepaire(); aller('repaire'); });
  clic('bilanRejouer', function () { quitterMission(); demarrerSolo(); });

  // La page se cache : pause (seul), sauvegarde de la progression.
  document.addEventListener('visibilitychange', function () { if (document.hidden && ecran === 'mission' && mission && !mission.enLigne && !apercu) ouvrirPause(); });
  window.JEL_SAVE.surFermeture(function () { if (carriere) sauver(); });

  // --- affiche (jaquette) et images du jeu : scènes posées par le code, sans menu ---
  function scenePosee(lieu, contrat, graine, ticks, pose) {
    partie.local({ graine: graine, config: configSolo(lieu, contrat, graine), camp: 0 });
    for (var i = 0; i < ticks; i++) partie.s.avancer([]);
    preparerMission(lieu, false);
    pose(partie.etat, mission, mission.N);
    var v = partie.etat.vo[0];
    mission.J.x = v.x; mission.J.z = v.y; mission.J.e = v.e; mission.J.tp = v.tp;
    partie.pause(true);
    mission.scene.oublier();
  }
  function ouvrirApercu(n) {
    apercu = n;
    document.body.classList.toggle('souris', window.innerWidth > 900);
    var S = window.CED_APERCUS[n - 1] || window.CED_APERCUS[0];
    scenePosee(S.lieu, S.contrat, S.graine, S.ticks, function (etat, m, N) { S.pose(etat, m, N, O, D); });
    aller('mission'); hudVisible();
    $('messages').textContent = '';
  }
  function ouvrirAffiche() {
    affiche = true;
    document.body.classList.add('affiche');
    document.querySelectorAll('.jel-langue').forEach(function (el) { el.style.display = 'none'; });
    ECRANS.forEach(function (e) { montrer(e, false); });
    montrer('hud', false); montrer('tactile', false);
    var S = window.CED_AFFICHE;
    scenePosee(S.lieu, 2, S.graine, S.ticks, function (etat, m, N) { S.pose(etat, m, N, O, D); });
    mission.affiche = S;
    ecran = 'affiche';
    var dessine = function () {
      requestAnimationFrame(dessine);
      if (!moteur || moteur.perdu) return;
      tempsJeu += 0.016;
      var C = S.camera, etat = partie.etat;
      VUE.e = C.e; VUE.x = C.x; VUE.z = C.z; VUE.y = C.e * HE + C.h; VUE.h = 0; VUE.t = tempsJeu; VUE.dt = 1; VUE.alpha = 1;
      moteur.debut({ x: C.x, y: VUE.y, z: C.z, lacet: C.lacet, tangage: C.tangage, fov: C.fov || 1.0, temps: tempsJeu, brume: [0.006, 0.009, 0.022], densite: 0.008 });
      mission.monde.situer(VUE);
      VUE.dehors = true;
      mission.scene.lumieres(etat, VUE, { moi: -1, lampe: false, lacet: C.lacet, tangage: C.tangage });
      mission.monde.dessinerFixe(etat, VUE);
      mission.scene.dessiner(etat, VUE, { moi: -1 });
      mission.monde.dessinerVerre();
      moteur.fin();
    };
    requestAnimationFrame(dessine);
  }

  // --- démarrage ---
  function initialiser() {
    partie = window.JEL_TR.creer({ sim: SIM, surEvenement: surEvenement });
    if (SAVE.existe(JEU)) { var d = SAVE.load(JEU); if (d && d.ced && d.ced.op) Object.keys(P.op).forEach(function (k) { if (d.ced.op[k] !== undefined) P.op[k] = d.ced.op[k]; }); }
    modeSouris(!('ontouchstart' in window) && !(navigator.maxTouchPoints > 0));
    peindreOptions();
    if (window.JEL_AFFICHE) { ouvrirAffiche(); return; }
    if (window.JEL_APERCU) { SON.regler({ son: false, musique: false }); ouvrirApercu(window.JEL_APERCU | 0); requestAnimationFrame(boucle); return; }
    SAVE.boutonEffacer({ jeu: JEU, conteneur: $('optEffacer'), apres: function () { carriere = false; chargerProgression({ ced: { op: P.op, vus: {} } }); aller('titre'); } });
    aller('titre');
    requestAnimationFrame(boucle);
    setTimeout(function () { if (!allumerMoteur() || mission || decor) return; try { preparerDecor(LIEUX[0]); } catch (e) { /* le fond des menus n'est pas indispensable */ } }, 80);
  }
  window.JEL_NIVEAUX = LIEUX.length * 3;
  window.CED = { P: P, partie: function () { return partie; }, mission: function () { return mission; } };
  initialiser();
})();
