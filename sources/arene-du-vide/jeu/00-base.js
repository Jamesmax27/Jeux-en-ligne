/* Arène du Vide — le jeu : écrans, rendu 3D, commandes, prédiction du pilote, sons, défis, parties en ligne.
   La simulation (window.JEL_SIM, bloc jel-sim) et le moteur temps réel (window.JEL_TR, bloc jel-tr) font
   toute la partie, sur l'appareil comme en ligne. Ce code déplace le pilote du joueur sans attendre (même
   fonction de déplacement que la simulation), envoie ses positions et ses tirs (partie.ordre), et montre
   l'état. Il ne décide jamais qui gagne : seule la simulation compte les points.
   Repères : la simulation a z vers le « sud » (avant = (sin l, 0, −cos l)) ; le moteur 3D a z vers le
   « nord » : on passe toujours z → −z pour dessiner. */
(function () {
  'use strict';

  const JEU = 'arene-du-vide';
  const SIM = window.JEL_SIM;
  const TR = window.JEL_TR;
  const O = SIM.outils;
  const R = O.R;
  const TICK = O.TICK;
  const NB_DEFIS = O.DEFIS.length;
  const MAX_ETOILES = NB_DEFIS * 3;
  window.JEL_NIVEAUX = NB_DEFIS;

  const $ = (id) => document.getElementById(id);
  const I18N = window.JEL_I18N;
  const T = (cle, vars) => (I18N ? I18N.t(cle, vars) : cle);
  const nombre = (x) => (I18N && I18N.nombre ? I18N.nombre(x) : String(x));
  const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  function angleCourt(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function creer(tag, classe, texte) { const e = document.createElement(tag); if (classe) e.className = classe; if (texte !== undefined) e.textContent = texte; return e; }
  function vider(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function montrerEl(id, oui) { const e = typeof id === 'string' ? $(id) : id; if (e) e.classList.toggle('cache', !oui); }
  function clic(id, f) { const el = $(id); if (el) el.addEventListener('click', (e) => { demarrerSon(); jouerSon('clic'); f(e); }); }
  const TACTILE = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;

  // --- Couleurs : 8 places (chacun pour soi) et 2 équipes ----------------------------------------
  const COULEURS = [[1, 0.36, 0.24], [0.24, 0.6, 1], [0.3, 0.9, 0.48], [1, 0.82, 0.24], [0.7, 0.42, 1], [1, 0.38, 0.75], [0.22, 0.9, 0.88], [0.92, 0.93, 0.96]];
  const EQUIPES = [[1, 0.36, 0.24], [0.24, 0.6, 1]];
  function css(c) { return 'rgb(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ')'; }
  // Couleur d'un pilote dans une partie : son équipe (règles d'équipes) ou sa place.
  function couleurPilote(etat, c) {
    if (etat && etat.rg !== O.RG_CPS) return EQUIPES[etat.eq[c] & 1];
    return COULEURS[c % 8];
  }

  // Pseudos inventés des robots (révélés seulement au bilan : en partie, tous ont l'air de vrais joueurs).
  const PSEUDOS = ['Kestrel', 'Vortex', 'Nadir', 'Orion7', 'Zephyrine', 'Cobalt', 'Lyra', 'Draxo', 'Nova', 'Talon', 'Sirius', 'Kaida', 'Ember', 'Quasar', 'Rook', 'Vega', 'Onyx', 'Halcyon', 'Pulsar', 'Mira', 'Juno', 'Ravik', 'Solace', 'Tycho'];

  // --- État de l'interface (jamais lu par la simulation) ---------------------------------------
  const IU = {
    ecran: 'titre',
    genre: '',                // 'defi', 'libre', 'ligne'
    defi: 0,
    camp: 0,
    noms: [],                 // pseudos par place (en ligne, profil du site)
    humains: [],              // places des vrais joueurs au départ (en ligne)
    pseudosRobots: [],        // pseudo inventé de chaque place
    tableau: false,
    lecon: 0,                 // défi dont la leçon animée est à l'écran
    pause: false,
  };

  // --- Progression et réglages (sauvegarde du site) ---------------------------------------------
  const P = {
    et: [], prochain: 1, vus: 0,   // vus : leçons animées déjà montrées (un bit par défi)
    cine: 0,                       // 1 : cinématique d'ouverture déjà vue (jamais remis à 0)
    op: { sens: 2, qualite: -1, son: true, inverser: false, vibre: true },
    lib: { format: 'cps8', regle: 'elim', arene: '*', niveau: 2, duree: 0, limite: 0, bonus: 1 },
    ligne: { format: 'cps8', regle: 'elim', carte: '*', niveau: 2 },
    stats: { parties: 0, victoires: 0, elims: 0 },
  };
  let carriere = false;       // vrai une fois un menu de jeu ouvert : on peut écrire la sauvegarde
  function chargerProgression(d) {
    d = d && typeof d === 'object' ? d : {};
    const a = d.av && typeof d.av === 'object' ? d.av : {};
    P.et = [];
    for (let i = 0; i < NB_DEFIS; i++) P.et.push(Array.isArray(a.et) && Number.isInteger(a.et[i]) ? borne(a.et[i], 0, 3) : 0);
    P.vus = Number.isInteger(a.vus) ? a.vus : 0;
    if (a.cine === 1) P.cine = 1;
    P.prochain = borne(Number.isInteger(d.niveau) ? d.niveau : 1, 1, NB_DEFIS);
    for (let i = 0; i < NB_DEFIS; i++) if (P.et[i] > 0) P.prochain = Math.max(P.prochain, Math.min(NB_DEFIS, i + 2));
    const op = a.op && typeof a.op === 'object' ? a.op : (d.options && typeof d.options === 'object' ? d.options : {});
    if (Number.isInteger(op.sens)) P.op.sens = borne(op.sens, 1, 3);
    if (Number.isInteger(op.qualite)) P.op.qualite = borne(op.qualite, -1, 2);
    if (typeof op.son === 'boolean') P.op.son = op.son;
    if (typeof op.inverser === 'boolean') P.op.inverser = op.inverser;
    if (typeof op.vibre === 'boolean') P.op.vibre = op.vibre;
    if (a.lib && typeof a.lib === 'object') for (const k in P.lib) if (typeof a.lib[k] === typeof P.lib[k]) P.lib[k] = a.lib[k];
    if (a.ligne && typeof a.ligne === 'object') for (const k in P.ligne) if (typeof a.ligne[k] === typeof P.ligne[k]) P.ligne[k] = a.ligne[k];
    if (a.stats && typeof a.stats === 'object') for (const k in P.stats) if (Number.isInteger(a.stats[k])) P.stats[k] = a.stats[k];
  }
  function totalEtoiles() { let n = 0; for (const x of P.et) n += x; return n; }
  function tousGagnes() { for (const x of P.et) if (!x) return false; return true; }
  function donnees() {
    return { v: 1, niveau: P.prochain, score: totalEtoiles(), options: { son: P.op.son },
      av: { et: P.et.slice(), vus: P.vus, cine: P.cine ? 1 : 0, op: Object.assign({}, P.op), lib: Object.assign({}, P.lib), ligne: Object.assign({}, P.ligne), stats: Object.assign({}, P.stats) } };
  }
  function sauver() {
    if (window.JEL_APERCU || window.JEL_AFFICHE || !carriere) return;
    try { if (window.JEL_SAVE) window.JEL_SAVE.save(JEU, donnees()); } catch (e) { /* stockage indisponible */ }
  }
  function ouvrirCarriere() {
    if (carriere) return;
    try { if (window.JEL_SAVE && window.JEL_SAVE.existe && window.JEL_SAVE.existe(JEU)) chargerProgression(window.JEL_SAVE.load(JEU)); } catch (e) { /* rien */ }
    carriere = true;
  }

  // --- Écrans ----------------------------------------------------------------------------------
  const ECRANS = ['titre', 'defis', 'brief', 'libre', 'ligne', 'salon', 'code', 'options', 'pause', 'bilan', 'lecon'];
  function aller(id) {
    for (const e of ECRANS) montrerEl(e, e === id);
    IU.ecran = id || 'jeu';
    montrerEl('hud', !id || id === 'pause');
    if (id) sortirPointeur();
    const premier = id && $(id) ? $(id).querySelector('.btn.principal:not(.cache), .btn:not(.cache)') : null;
    if (premier && !TACTILE) { try { premier.focus({ preventScroll: true }); } catch (e) { /* rien */ } }
  }
  function toast(texte, genre, ms) {
    const z = $('toasts');
    const d = creer('div', 'toast' + (genre ? ' ' + genre : ''), texte);
    z.appendChild(d);
    while (z.children.length > 3) z.removeChild(z.firstChild);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, ms || 2600);
  }
  function vibrer(ms) { if (P.op.vibre && navigator.vibrate && !window.JEL_APERCU) try { navigator.vibrate(ms); } catch (e) { /* rien */ } }
  function duree(s) { s = Math.max(0, Math.ceil(s)); const m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function graineNeuve() { return window.JEL_APERCU ? 4242 + (window.JEL_APERCU | 0) : (Math.random() * 0x7fffffff) >>> 0; }
