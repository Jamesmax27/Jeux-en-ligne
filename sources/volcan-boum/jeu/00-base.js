/* Volcan Boum — le jeu : écrans, rendu 3D, commandes, sons, parcours solo, parties en ligne.
   La simulation (window.JEL_SIM, bloc jel-sim) et le moteur temps réel (window.JEL_TR, bloc jel-tr)
   font toute la partie, sur l'appareil comme en ligne ; ce code ne fait que montrer l'état et
   envoyer les ordres du joueur (partie.ordre). Rien ici ne décide qui tombe ni qui gagne. */
(function () {
  'use strict';

  const JEU = 'volcan-boum';
  const SIM = window.JEL_SIM;
  const TR = window.JEL_TR;
  const O = SIM.outils;
  const C = O.C;
  const U = 256;                       // unités de la simulation par mètre
  const NB_NIVEAUX = O.NIVEAUX.length;
  const MAX_ETOILES = NB_NIVEAUX * 3;
  window.JEL_NIVEAUX = NB_NIVEAUX;

  const $ = (id) => document.getElementById(id);
  const I18N = window.JEL_I18N;
  const tr = (cle, vars) => (I18N ? I18N.t(cle, vars) : cle);
  const nombre = (x) => (I18N && I18N.nombre ? I18N.nombre(x) : String(x));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  function angleCourt(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

  // Couleurs des 8 places (le dessin des cornes et de la crête change aussi : on se reconnaît sans la couleur).
  const COULEURS = ['#ff4f3a', '#3f9bff', '#3fd46a', '#ffd93a', '#a56bff', '#ff6ec7', '#2fe3d6', '#f2f2fa'];
  const COULEUR_VOLCAN = '#ffa21a';

  // État de l'interface (jamais lu par la simulation).
  const JEUX = {
    ecran: 'titre',
    contexte: 'titre',        // 'titre' (démonstration), 'solo', 'ligne' (en ligne ou contre des robots depuis « Jouer en ligne »)
    niveau: 1,                // niveau solo en cours
    camp: 0,                  // ma place dans la partie
    pause: false,
    mode: 'ffa4', carte: '*', robots: 2,   // choix de l'écran « Jouer en ligne »
    code: '', creer: false, essaisCode: 0, saisie: '',
    noms: [],                 // pseudos par place (en ligne)
    humains: [],              // places des vrais joueurs au départ d'une partie en ligne (gardent leur nom si un robot les remplace)
    nomsSalon: [], moiSalon: -1,
    regarde: false,           // éliminé : « Regarder la suite » choisi
    fini: false,
    tuto: 0,                  // étape du tutoriel du niveau 1 (0 : aucun)
    introNiveau: 0,           // niveau présenté par l'écran « intro » (0 : règles du jeu)
    tutoFait: { bouge: false, ramasse: false, lance: false },
    tactile: false,
    debug: false,
  };

  // --- Progression solo (sauvegarde du site) ------------------------------------------------
  let etoiles = [], debloque = 1, muet = false;
  function chargerProgression() {
    let d = null;
    try { d = window.JEL_SAVE ? window.JEL_SAVE.load(JEU) : null; } catch (e) { d = null; }
    d = d || {};
    etoiles = [];
    for (let i = 0; i < NB_NIVEAUX; i++) etoiles.push(Array.isArray(d.etoiles) && Number.isInteger(d.etoiles[i]) ? clamp(d.etoiles[i], 0, 3) : 0);
    debloque = clamp(Number.isInteger(d.debloque) ? d.debloque : Number.isInteger(d.niveau) ? d.niveau : 1, 1, NB_NIVEAUX);
    for (let j = 0; j < NB_NIVEAUX; j++) if (etoiles[j] > 0) debloque = Math.max(debloque, Math.min(NB_NIVEAUX, j + 2));
    muet = !!(d.options && d.options.muet);
  }
  function totalEtoiles() { let n = 0; for (const x of etoiles) n += x; return n; }
  function tousGagnes() { for (const x of etoiles) if (!x) return false; return true; }
  function donnees(niveau) { return { niveau, score: totalEtoiles(), etoiles: etoiles.slice(), debloque, options: { muet } }; }
  function enregistrer(niveau) {
    if (window.JEL_APERCU || window.JEL_AFFICHE) return;
    try { if (window.JEL_SAVE) window.JEL_SAVE.save(JEU, donnees(niveau || debloque)); } catch (e) { /* stockage indisponible */ }
  }

  // --- Petits outils d'interface -----------------------------------------------------------
  function montrer(id) {
    for (const e of ['titre', 'niveaux', 'intro', 'pause', 'bilan', 'ligne', 'code', 'salon', 'classement', 'podium']) {
      const el = $(e);
      if (el) el.classList.toggle('cache', e !== id);
    }
    JEUX.ecran = id || 'jeu';
    const premier = id && $(id) ? $(id).querySelector('.btn.principal:not(.hidden), .btn:not(.hidden)') : null;
    if (premier && !JEUX.tactile) { try { premier.focus({ preventScroll: true }); } catch (e) { /* rien */ } }
  }
  function toast(texte, genre) {
    const z = $('toasts');
    const d = document.createElement('div');
    d.className = 'toast' + (genre ? ' ' + genre : '');
    d.textContent = texte;
    z.appendChild(d);
    while (z.children.length > 3) z.removeChild(z.firstChild);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 2700);
  }
  function pastille(couleur) {
    const s = document.createElement('span');
    s.className = 'pt';
    s.style.background = couleur;
    return s;
  }
  function clic(id, f) { const el = $(id); if (el) el.addEventListener('click', f); }

  // Nom affiché d'une place : pseudo en ligne, « Toi », ou le nom du dragonneau (robots).
  function nomDe(c, etat) {
    if (c === JEUX.camp && JEUX.contexte !== 'titre') return tr('toi');
    const pseudo = JEUX.noms[c];
    if (typeof pseudo === 'string' && pseudo) return pseudo;
    const robot = etat && etat.ctl && etat.ctl[c] > 0;
    if (JEUX.contexte === 'ligne' && (!robot || JEUX.humains.includes(c))) return tr('joueur', { n: nombre(c + 1) });
    return tr('dragon.' + c);
  }
  function estRobot(c, etat) { return !!(etat && etat.ctl && etat.ctl[c] > 0); }
