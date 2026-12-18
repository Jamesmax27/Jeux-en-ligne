/*
 * Tempête de cocos — le jeu (scène 3D, marins, objets, sons, partie, menus, leçons).
 * Les fichiers de jeu/ sont recopiés à la suite dans le bloc tc-jeu par sources/tempete-de-cocos/assembler.mjs.
 *
 * La simulation (bloc jel-sim) décide de tout : objets, coups, points, canon, Grande Pieuvre. Ici on dessine
 * l'état à une heure d'affichage lissée, on joue les sons, on prédit le coup du joueur pour répondre tout de
 * suite, et on envoie des ordres par le moteur temps réel du site (JEL_TR) : seul sur l'appareil contre des
 * robots, ou en ligne jusqu'à 8.
 *
 * 10-base : espace commun TC (textes, écrans, couleurs, noms, progression gardée par JEL_SAVE).
 */
(function () {
  'use strict';
  var TC = window.TC = window.TC || {};
  var I = window.JEL_I18N, SIM = window.JEL_SIM;
  TC.JEU = 'tempete-de-cocos';
  TC.SIM = SIM; TC.O = SIM.outils; TC.TR = window.JEL_TR; TC.T3 = window.THREE;
  var O = TC.O;

  function T(cle, v) { return I.t(cle, v); }
  function $(id) { return document.getElementById(id); }
  function montrer(id, oui) { var el = typeof id === 'string' ? $(id) : id; if (el) el.classList.toggle('hidden', !oui); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function creer(balise, classe, texte) { var el = document.createElement(balise); if (classe) el.className = classe; if (texte !== undefined) el.textContent = texte; return el; }
  function vider(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  TC.T = T; TC.$ = $; TC.montrer = montrer; TC.borne = borne; TC.creer = creer; TC.vider = vider;
  TC.deuxPoints = function () { var l = 'fr'; try { l = I.getLang(); } catch (e) { /* français */ } return l === 'fr' ? ' : ' : ': '; };
  TC.nombre = function (n) { try { return I.nombre ? I.nombre(n) : String(n); } catch (e) { return String(n); } };

  // Sons : le module 40-son peut manquer ou échouer sans arrêter le jeu.
  TC.jouerSon = function (nom, o) { try { if (TC.son) TC.son.jouer(nom, o); } catch (e) { /* silencieux */ } };
  TC.musique = function (nom, o) { try { if (TC.son) TC.son.musique(nom, o); } catch (e) { /* silencieux */ } };
  TC.demarrerSon = function () { try { if (TC.son) TC.son.demarrer(); } catch (e) { /* silencieux */ } };

  // --- Couleurs ------------------------------------------------------------------------------
  // Huit couleurs de camp (chacun pour soi), les deux premières pour les équipages des modes à deux navires,
  // les quatre premières pour les chaloupes des duos, l'or pour le galion face à la Grande Pieuvre.
  TC.COULEURS = [0x2f8be6, 0xe8453c, 0x3cbf5a, 0xf2c230, 0x9b5de5, 0xff8c2a, 0xff6fb5, 0x20c9c0];
  TC.css = function (hex) { return '#' + ('00000' + (hex >>> 0).toString(16)).slice(-6); };
  TC.OR = 0xffc93c;
  // Couleur de l'équipe t dans la famille de règles md (0 navires, 1 chacun pour soi, 2 duos, 3 géant).
  TC.couleurEquipe = function (md, t) { return md === 3 ? TC.OR : TC.COULEURS[t & 7]; };

  // --- Écrans --------------------------------------------------------------------------------
  var ECRANS = ['titre', 'carriere', 'lecon', 'libre', 'ligne', 'salon', 'code', 'vestiaire', 'options', 'pause', 'bilan', 'erreur'];
  TC.ecran = '';
  TC.aller = function (nom) {
    TC.ecran = nom;
    ECRANS.forEach(function (e) { montrer(e, e === nom); });
    var enJeu = nom === 'jeu' || nom === 'pause';
    montrer('hud', enJeu);
    montrer('zoneFrappe', nom === 'jeu');
    if (!enJeu) montrer('entracte', false);
    document.body.classList.toggle('en-jeu', enJeu);
    document.body.classList.toggle('vestiaire', nom === 'vestiaire');
    if (TC.surEcran) TC.surEcran(nom);
  };

  // --- Progression (gardée par JEL_SAVE : niveau = prochain niveau de la carrière, score = étoiles) ----
  var NIV = O.NIVEAUX.length;
  TC.NIV = NIV;
  var P = TC.P = {
    niv: 1,                                   // prochain niveau de la carrière (1 à 20, 21 = tout est fait)
    et: [],                                   // étoiles de chaque niveau (bits 1 victoire, 2 et 4 précision)
    op: { son: true, musique: true, vibre: true },
    st: [0, 1, 0],                            // tenue : espèce, chapeau, rame
    lib: { mode: 'equipes', carte: '*', niveau: 2 },
    prive: { mode: 'equipes', carte: '*', niveau: 2 },
    vus: {},                                  // conseils déjà montrés
    stats: { parties: 0, gagnees: 0, enLigne: 0, parfaits: 0, renvois: 0, record: 0 },
  };
  TC.carriere = false;                        // vrai une fois « Jouer » touché : on peut alors écrire la sauvegarde
  function modeSur(m, defaut) { return O.MODES.indexOf(m) >= 0 ? m : defaut; }
  function reglagesSurs(r, defaut) {
    r = r || {};
    return { mode: modeSur(r.mode, defaut.mode), carte: O.CARTES.indexOf(r.carte) >= 0 ? r.carte : '*', niveau: borne((r.niveau | 0) || 2, 1, 3) };
  }
  TC.charger = function (d) {
    d = d || {};
    var q = d.tc || {};
    P.niv = borne((q.niv || d.niveau || 1) | 0, 1, NIV + 1);
    P.et = [];
    for (var i = 1; i <= NIV; i++) P.et[i] = q.et && q.et[i] ? q.et[i] & 7 : 0;
    Object.keys(P.op).forEach(function (k) { if (q.op && q.op[k] !== undefined) P.op[k] = !!q.op[k]; });
    if (Array.isArray(q.st) && q.st.length === 3) P.st = [borne(q.st[0] | 0, 0, O.ESPECES - 1), borne(q.st[1] | 0, 0, O.CHAPEAUX - 1), borne(q.st[2] | 0, 0, O.RAMES - 1)];
    P.lib = reglagesSurs(q.lib, { mode: 'equipes' });
    P.prive = reglagesSurs(q.prive, { mode: 'equipes' });
    P.vus = q.vus && typeof q.vus === 'object' ? q.vus : {};
    Object.keys(P.stats).forEach(function (k) { if (q.stats && q.stats[k] !== undefined) P.stats[k] = q.stats[k] | 0; });
    // Une tenue qui n'est plus débloquée (sauvegarde ancienne) revient à la première.
    if (!TC.ouvert('es', P.st[0])) P.st[0] = 0;
    if (!TC.ouvert('ch', P.st[1])) P.st[1] = 0;
    if (!TC.ouvert('ra', P.st[2])) P.st[2] = 0;
  };
  TC.sauver = function () {
    if (!TC.carriere) return;
    try {
      window.JEL_SAVE.save(TC.JEU, { niveau: Math.min(P.niv, NIV), score: TC.etoilesTotal(), options: { son: P.op.son, musique: P.op.musique },
        tc: { niv: P.niv, et: P.et, op: P.op, st: P.st, lib: P.lib, prive: P.prive, vus: P.vus, stats: P.stats } });
    } catch (e) { /* sans stockage : la partie continue */ }
  };
  function bits(x) { x = x | 0; return (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1); }
  TC.bits = bits;
  TC.etoilesTotal = function () { var s = 0; for (var i = 1; i <= NIV; i++) s += bits(P.et[i]); return s; };
  TC.etoilesMax = function () { return NIV * 3; };
  TC.toutFait = function () { for (var i = 1; i <= NIV; i++) if (!(P.et[i] & 1)) return false; return true; };

  // Vestiaire : espèces, chapeaux et rames débloqués avec les étoiles de la carrière (jamais achetés).
  TC.SEUILS = {
    es: [0, 0, 0, 0, 6, 14, 24, 36],          // chat, chien, ours, lapin, raton laveur, cochon, renard, grenouille
    ch: [0, 0, 4, 10, 20, 45],                // bandana, tricorne, chapeau de paille, bonnet, bicorne, couronne de coquillages
    ra: [0, 8, 17, 30, 55],                   // rame de bois, pagaie verte, rame rayée, rame de corail, rame d'or
  };
  TC.ouvert = function (genre, i) { return TC.etoilesTotal() >= (TC.SEUILS[genre][i] || 0); };
  // Objets débloqués en passant de a à b étoiles : [['es', 4], …]
  TC.debloques = function (a, b) {
    var l = [];
    ['es', 'ch', 'ra'].forEach(function (g) { TC.SEUILS[g].forEach(function (s, i) { if (s > a && s <= b) l.push([g, i]); }); });
    return l;
  };

  // --- Noms -----------------------------------------------------------------------------------
  TC.nomEspece = function (i) { return T('espece.' + (i & 15)); };
  // Nom d'un marin dans la partie : « Toi », l'espèce (robots de la carrière et de la partie libre),
  // « Joueur n » (autre vrai joueur, en ligne).
  TC.nomMarin = function (e, c, moi, enLigne) {
    if (c === moi) return T('nom.toi');
    if (enLigne && e.ctl && e.ctl[c] === 0) return T('nom.joueur', { n: c + 1 });
    return TC.nomEspece(e.st[c] & 15);
  };
  // Nom d'une équipe : couleur de l'équipage (deux navires, duos), « la Grande Pieuvre » n'est pas une équipe.
  TC.nomEquipe = function (md, t) { return md === 3 ? T('equipe.galion') : md === 2 ? T('equipe.chaloupe.' + t) : T('equipe.navire.' + t); };

  TC.graineNeuve = function () { return (Math.floor(Math.random() * 4294967294) + 1) >>> 0; };
  TC.vibrer = function (ms) { try { if (P.op.vibre && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* rien */ } };
  TC.reglerSon = function () { try { if (TC.son) TC.son.regler({ son: P.op.son, musique: P.op.musique }); } catch (e) { /* rien */ } };
  TC.duree = function (ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };

  // Hasard du dessin (jamais celui de la simulation) : stable pour un objet donné.
  TC.hash = function (n) { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
})();
