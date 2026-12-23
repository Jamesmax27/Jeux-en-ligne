  // =============================================================================================
  // Menus : titre, 20 défis, partie libre, parties en ligne (partie rapide, partie privée ou ouverte,
  // code, salle d'attente), pause, options, bilan. Événements du moteur temps réel.
  // =============================================================================================
  const FORMATS_LIGNE = ['cps8', 'cps4', 'e2', 'e4', 'r2', 'r3', 'r4'];
  const FORMATS_LIBRE = ['cps4', 'cps8', 'e2', 'r3', 'e4'];
  const REGLES = ['elim', 'drap', 'zone'];
  const DUREES_LIBRE = [0, 3, 5, 10, 15];
  const LIMITES_LIBRE = [0, 1, 2, 3];          // standard, court (× 0,5), long (× 2), sans limite
  function modeDe(format, regle) { return format === 'cps8' || format === 'cps4' ? format : format + (REGLES.indexOf(regle) >= 0 ? regle : 'elim'); }
  function aMode(m) { return typeof m === 'string' && Object.prototype.hasOwnProperty.call(SIM.modes, m); }
  function formatDe(m) { return O.INFOS[m] ? O.INFOS[m].format : 'cps8'; }
  function regleDe(m) { return m.length > 2 && !/^cps/.test(m) ? m.slice(2) : 'elim'; }

  let ctx = { genre: '', defi: 0, mode: 'cps8', carte: '*', niveau: 2, salon: null, ouvert: false, config: null, graine: 1 };
  let recherche = { sorte: '', salon: null, ouvert: false, retour: false, n: 1, max: 8, reste: 0, mode: 'cps8', niveau: 2, connu: false, vu: false, chef: false, essai: 0 };
  let minuterieBilan = 0;

  // Pseudos des robots : tirés de la graine de la partie (les mêmes sur tous les appareils).
  function pseudosDe(e) {
    const l = PSEUDOS.slice();
    let s = (e.ng | 0) + 17;
    for (let i = l.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; const j = s % (i + 1); const x = l[i]; l[i] = l[j]; l[j] = x; }
    return l;
  }

  // --- Titre --------------------------------------------------------------------------------------
  function peindreTitre() {
    const n = totalEtoiles();
    $('titreRecord').textContent = carriere && n > 0 ? T('titre.etoiles', { n, max: MAX_ETOILES }) : '';
  }
  function allerTitre() { quitterJeu(); peindreTitre(); aller('titre'); }

  // --- Défis ---------------------------------------------------------------------------------------
  function peindreDefis() {
    $('defisEtoiles').textContent = T('defis.etoiles', { n: totalEtoiles(), max: MAX_ETOILES });
    const z = $('grilleDefis');
    vider(z);
    for (let n = 1; n <= NB_DEFIS; n++) {
      const ouvert = n <= P.prochain || window.JEL_DEBUG;
      const b = creer('button', 'case' + (ouvert ? '' : ' fermee') + (n === P.prochain ? ' prochaine' : ''));
      b.appendChild(document.createTextNode(String(n)));
      const et = creer('span', 'et');
      for (let i = 0; i < 3; i++) { if (i < P.et[n - 1]) et.appendChild(document.createTextNode('★')); else et.appendChild(creer('i', '', '★')); }
      b.appendChild(et);
      b.setAttribute('aria-label', T('defis.aria', { n, e: P.et[n - 1] }));
      b.disabled = !ouvert;
      if (ouvert) b.addEventListener('click', () => { jouerSon('clic'); ouvrirBrief(n); });
      z.appendChild(b);
    }
    aller('defis');
    const p = z.querySelector('.prochaine');
    if (p) try { p.scrollIntoView({ block: 'center' }); } catch (e) { /* rien */ }
  }
  function texteObjectif(o) { return T('obj.' + o[0], { n: o[1] }); }
  function texteBut(rg, limite) { return T('but.' + ['cps', 'elim', 'drap', 'zone'][rg], { n: limite }); }
  function ouvrirBrief(n) {
    const D = O.DEFIS[n - 1];
    ctx.defi = n;
    $('briefTitre').textContent = T('brief.titre', { n, nom: T('defi.' + n) });
    $('briefLieu').textContent = T('arene.' + O.NOMS_ARENES[D.ar]);
    const taille = D.eq.filter((x) => x === D.eq[0]).length, adv = D.eq.length - 1;
    let but = texteBut(D.rg, D.limite);
    but += ' ' + (D.rg === O.RG_CPS ? (adv === 1 ? T('brief.duel') : T('brief.melee', { n: adv })) : T('brief.equipes', { n: taille }));
    $('briefBut').textContent = but;
    const l = $('briefDefis');
    vider(l);
    const faits = P.et[n - 1];
    const items = [T('obj.victoire'), texteObjectif(D.e2), texteObjectif(D.e3)];
    items.forEach((t, i) => l.appendChild(creer('li', i < faits ? 'fait' : '', t)));
    const lecon = T('lecon.' + n);
    $('briefLecon').textContent = lecon !== 'lecon.' + n ? lecon : '';
    aller('brief');
  }
  function lancerDefi(n) {
    ctx.genre = 'defi'; ctx.defi = n;
    const graine = graineNeuve();
    ctx.graine = graine; ctx.config = O.configDefi(n);
    IU.noms = []; IU.humains = [];
    creerPartie().local({ graine, config: ctx.config, camp: 0 });
  }

  // --- Partie libre ----------------------------------------------------------------------------
  function puces(id, valeurs, actuelle, libelle, choisir) {
    const z = $(id);
    vider(z);
    for (const v of valeurs) {
      const b = creer('button', 'btn' + (String(v) === String(actuelle) ? ' choisi' : ''), libelle(v));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(v) === String(actuelle) ? 'true' : 'false');
      b.addEventListener('click', () => { jouerSon('clic'); choisir(v); });
      z.appendChild(b);
    }
  }
  // Choix de l'arène : vignettes (bloc av-vignettes, WebP en base64, préparées par outils/vignettes.mjs),
  // « Au hasard » en premier, seulement les arènes où se joue la règle choisie ; un choix gardé qui
  // n'y convient plus revient à « Au hasard ».
  let VIGNETTES = null;
  function vignette(id) {
    if (!VIGNETTES) { try { VIGNETTES = JSON.parse(($('av-vignettes') || {}).textContent || '{}') || {}; } catch (e) { VIGNETTES = {}; } }
    return VIGNETTES[id] ? 'url(data:image/webp;base64,' + VIGNETTES[id] + ')' : '';
  }
  function arenesPour(mode) { const i = O.INFOS[mode]; return i ? O.cartesPour(i.rg).map((n) => O.NOMS_ARENES[n]) : O.NOMS_ARENES.slice(); }
  function areneValable(mode, a) { return a === '*' || arenesPour(mode).indexOf(a) >= 0 ? a : '*'; }
  // Bande de deux rangées qui défile de côté (doigt, molette, clavier) : la page reste courte sur téléphone.
  function pucesArenes(id, mode, actuelle, choisir, act) {
    const z = $(id), defile = z.scrollLeft, premiere = !z.classList.contains('vignettes');
    vider(z);
    z.classList.add('vignettes');
    if (premiere) z.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || z.scrollWidth <= z.clientWidth) return;
      const avant = z.scrollLeft;
      z.scrollLeft += e.deltaY;
      if (z.scrollLeft !== avant) e.preventDefault();
    }, { passive: false });
    let choisie = null;
    for (const a of ['*'].concat(arenesPour(mode))) {
      const oui = a === actuelle;
      const b = creer('button', 'vign' + (a === '*' ? ' hasard' : '') + (oui ? ' choisi' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', oui ? 'true' : 'false');
      if (act) b.dataset.act = act;
      const img = creer('span', 'img');
      img.setAttribute('aria-hidden', 'true');
      if (a !== '*') { const v = vignette(a); if (v) img.style.backgroundImage = v; }
      else img.innerHTML = '<svg viewBox="0 0 48 48"><path d="M6 15h9c6 0 9 4 12 9s6 9 12 9h3M6 33h9c3 0 5-1.5 7-4M30 19c2-2.5 4-4 9-4h3M37 10l6 5-6 5M37 28l6 5-6 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      b.appendChild(img);
      b.appendChild(creer('span', 'nom', T(a === '*' ? 'arene.hasard' : 'arene.' + a)));
      b.addEventListener('click', () => { jouerSon('clic'); choisir(a); });
      z.appendChild(b);
      if (oui) choisie = b;
    }
    // la bande garde sa place ; une arène choisie hors de vue (choix gardé) y est amenée
    z.scrollLeft = defile;
    if (choisie) requestAnimationFrame(() => {
      const g = choisie.offsetLeft, d = g + choisie.offsetWidth;
      if (z.clientWidth && (g < z.scrollLeft || d > z.scrollLeft + z.clientWidth)) z.scrollLeft = Math.max(0, g - 8);
    });
  }
  function peindreLibre() {
    const L = P.lib;
    if (FORMATS_LIBRE.indexOf(L.format) < 0) L.format = 'cps8';
    puces('libFormats', FORMATS_LIBRE, L.format, (f) => T('format.' + f), (v) => { L.format = v; peindreLibre(); });
    const equipes = !/^cps/.test(L.format);
    montrerEl($('libRegles').previousElementSibling, equipes); montrerEl('libRegles', equipes);
    puces('libRegles', REGLES, L.regle, (r) => T('regle.' + r), (v) => { L.regle = v; peindreLibre(); });
    const modeLibre = modeDe(L.format, L.regle);
    L.arene = areneValable(modeLibre, L.arene);
    pucesArenes('libArenes', modeLibre, L.arene, (v) => { L.arene = v; peindreLibre(); });
    puces('libNiveaux', [1, 2, 3], L.niveau, (n) => T('niveau.' + n), (v) => { L.niveau = v; peindreLibre(); });
    puces('libDurees', DUREES_LIBRE, L.duree, (d) => d ? T('libre.minutes', { n: d }) : T('libre.standard'), (v) => { L.duree = v; peindreLibre(); });
    puces('libLimites', LIMITES_LIBRE, L.limite, (d) => T('libre.limite.' + d), (v) => { L.limite = v; peindreLibre(); });
    puces('libBonus', [1, 0], L.bonus, (b) => T(b ? 'oui' : 'non'), (v) => { L.bonus = v; peindreLibre(); });
    aller('libre');
  }
  function lancerLibre() {
    const L = P.lib, graine = graineNeuve();
    const mode = modeDe(L.format, L.regle);
    const config = TR.configMode(SIM, { mode, carte: L.arene === '*' ? undefined : L.arene, niveau: L.niveau }, 1, graine);
    const rg = O.INFOS[mode].rg, lim = O.LIMITES[rg];
    config.libre = { arene: O.NOMS_ARENES.indexOf(config.carte), bonus: L.bonus ? 1 : 0 };
    if (L.duree) config.libre.duree = L.duree * 1200;
    if (L.limite === 1) config.libre.limite = Math.max(1, Math.round(lim.limite / 2));
    else if (L.limite === 2) config.libre.limite = lim.limite * 2;
    else if (L.limite === 3) config.libre.limite = 999;
    ctx.genre = 'libre'; ctx.graine = graine; ctx.config = config; ctx.defi = 0;
    IU.noms = []; IU.humains = [];
    sauver();
    creerPartie().local({ graine, config, camp: 0 });
  }

  // --- En ligne --------------------------------------------------------------------------------
  function modeLigne() { return modeDe(P.ligne.format, P.ligne.regle); }
  function peindreLigne() {
    const f = FORMATS_LIGNE.indexOf(P.ligne.format) >= 0 ? P.ligne.format : 'cps8';
    P.ligne.format = f;
    document.querySelectorAll('[data-act="trMode"]').forEach((b) => { const oui = b.dataset.f === f; b.classList.toggle('choisi', oui); b.setAttribute('aria-pressed', oui ? 'true' : 'false'); });
    montrerEl('trReglesBloc', !/^cps/.test(f));
    document.querySelectorAll('[data-act="trRegle"]').forEach((b) => { const oui = b.dataset.v === P.ligne.regle; b.classList.toggle('choisi', oui); b.setAttribute('aria-pressed', oui ? 'true' : 'false'); });
    document.querySelectorAll('[data-act="trNiveau"]').forEach((b) => { const oui = Number(b.dataset.v) === P.ligne.niveau; b.classList.toggle('choisi', oui); b.setAttribute('aria-pressed', oui ? 'true' : 'false'); });
    P.ligne.carte = areneValable(modeLigne(), P.ligne.carte);
    pucesArenes('trArenes', modeLigne(), P.ligne.carte, (v) => { P.ligne.carte = v; peindreLigne(); sauver(); }, 'trCarte');
  }
  function ouvrirLigne(cleMessage, appelCreer) {
    ouvrirCarriere();
    peindreLigne();
    const m = $('trMessage');
    m.textContent = cleMessage ? T(cleMessage) : '';
    montrerEl(m, !!cleMessage);
    document.querySelectorAll('[data-tr="creer"]').forEach((b) => b.classList.toggle('appel', !!appelCreer));
    aller('ligne');
  }
  // Recherche : sorte 'rapide', 'creer' (code tiré ici, o.ouvert : partie ouverte à tous), 'code' (o.code),
  // 'rejoindre' (la plus ancienne partie ouverte qui a une place).
  function chercherEnLigne(sorte, o) {
    o = o || {};
    clearTimeout(minuterieBilan);
    const mode = aMode(o.mode) ? o.mode : modeLigne(), niveau = o.niveau >= 1 && o.niveau <= 3 ? o.niveau : P.ligne.niveau;
    const carte = o.carte !== undefined ? o.carte : P.ligne.carte;
    recherche = { sorte, salon: null, ouvert: !!o.ouvert, retour: !!o.retour, n: 1, max: SIM.modes[mode].equipes.length, reste: 0,
      mode, niveau, carte, connu: sorte === 'rapide' || sorte === 'creer', vu: false, chef: false, essai: o.essai | 0 };
    const choix = { mode, niveau, noms: 1 };
    if (carte !== '*') choix.carte = carte;
    if (sorte === 'creer') { recherche.salon = o.code || TR.codeSalon(); choix.salon = recherche.salon; choix.creer = 1; choix.chef = 1; if (o.ouvert) choix.ouvert = 1; }
    else if (sorte === 'code') { recherche.salon = o.code; choix.salon = o.code; }
    else if (sorte === 'rejoindre') { choix.salon = TR.codeSalon(); choix.rejoindre = 1; }
    ctx = { genre: 'ligne', defi: 0, mode, carte, niveau, salon: recherche.salon, ouvert: recherche.ouvert, config: null, graine: 1 };
    IU.noms = []; IU.humains = []; IU.nomsSalon = []; IU.moiSalon = -1;
    aller('salon');
    peindreSalle();
    const graine = graineNeuve();
    creerPartie().chercher({ config: choix, repli: { graine, config: TR.configMode(SIM, { mode, carte: carte === '*' ? undefined : carte, niveau }, 1, graine), camp: 0 } });
  }
  function peindreSalle() {
    const r = recherche, chef = r.sorte === 'creer' || r.chef, rapide = r.sorte === 'rapide';
    $('salonTitre').textContent = T(rapide ? 'tr.recherche' : chef ? (r.ouvert ? 'tr.salleOuverte' : 'tr.sallePrivee') : 'tr.salle');
    const infos = $('trInfos');
    infos.textContent = !r.connu ? '' : T('format.' + formatDe(r.mode)) + (/^cps/.test(r.mode) ? '' : ' · ' + T('regle.' + regleDe(r.mode))) + (rapide ? '' : ' · ' + T('niveau.' + r.niveau));
    montrerEl(infos, r.connu);
    const code = !rapide && !!r.salon && (chef || r.vu);
    montrerEl('trCode', code); montrerEl('trCodeAide', code);
    $('trCode').textContent = code ? r.salon : '';
    $('trCodeAide').textContent = !code ? '' : T(chef ? (r.ouvert ? 'tr.codeAideOuverte' : 'tr.codeAide') : 'tr.codeAideInvite');
    const places = r.max || SIM.modes[r.mode].equipes.length, n = Math.min(r.n, places);
    $('trJoueurs').textContent = T('tr.joueurs', { n, max: places });
    const z = $('trSieges');
    if (z.childElementCount !== places || z.dataset.n !== String(n)) {
      vider(z); z.dataset.n = String(n);
      for (let i = 0; i < places; i++) z.appendChild(creer('i', i < n ? 'pris' : ''));
    }
    const noms = $('trNoms');
    vider(noms);
    const ns = IU.nomsSalon || [];
    for (let i = 0; i < Math.min(n, ns.length); i++) noms.appendChild(creer('span', '', i === IU.moiSalon ? T('hud.toi') : ns[i] || T('hud.joueur', { n: i + 1 })));
    let compte;
    if (partie && partie.mode === 'connexion') compte = T('tr.connexion');
    else if (rapide) compte = T('tr.compte', { n: Math.ceil(r.reste / 1000) });
    else if (chef && r.sorte !== 'creer') compte = T('tr.chefNouveau');
    else if (chef) compte = T(n > 1 ? 'tr.attenteChef' : 'tr.attenteSeul');
    else if (r.vu) compte = T('tr.attenteLancement');
    else compte = T('tr.connexion');
    $('trCompte').textContent = compte;
    const lancer = (rapide || chef) && n >= 2 && !(partie && partie.mode === 'connexion');
    montrerEl('trLancer', lancer);
    if (lancer) $('trLancer').textContent = T('tr.lancer', { n });
  }
  // Pseudos, mode, niveau, code et « créateur » : envoyés par le lanceur avec l'annonce d'attente et la
  // partie trouvée ; jamais du texte libre (pseudos du profil, déjà filtrés par le site).
  function pseudo(x) { return typeof x === 'string' ? x.replace(/[\u0000-\u001f]/g, '').slice(0, 24) : ''; }
  window.addEventListener('message', (ev) => {
    if (ev.source !== window.parent) return;
    const d = ev.data;
    if (!d || d.type !== 'jel-tr') return;
    if (d.etat === 'trouve') {
      if (Array.isArray(d.humains)) IU.humains = d.humains.filter((c) => Number.isInteger(c) && c >= 0 && c < 8);
      if (Array.isArray(d.noms)) IU.noms = d.noms.map(pseudo);
      return;
    }
    if (d.etat !== 'attente' || IU.ecran !== 'salon' || !partie || partie.mode !== 'recherche') return;
    if (aMode(d.mode) && d.niveau >= 1 && d.niveau <= 3) { recherche.mode = d.mode; recherche.niveau = d.niveau | 0; recherche.connu = true; }
    if (TR.salonValide(d.salon)) { recherche.salon = d.salon; recherche.ouvert = d.ouvert === true; if (d.chef === true) recherche.chef = true; }
    if (Number.isInteger(d.max) && d.max >= 2) recherche.max = d.max;
    if (Number.isInteger(d.n) && d.n >= 1) { recherche.n = d.n; if (d.n >= 2) recherche.vu = true; }
    if (Array.isArray(d.noms)) IU.nomsSalon = d.noms.map(pseudo);
    if (Number.isInteger(d.moi)) IU.moiSalon = d.moi;
    ctx.mode = recherche.mode; ctx.niveau = recherche.niveau; ctx.salon = recherche.salon; ctx.ouvert = recherche.ouvert;
    peindreSalle();
  });

  // Code d'une partie privée : pavé à l'écran et clavier.
  let saisie = '';
  function peindreSaisie() { $('trSaisie').textContent = (saisie + '····').slice(0, 4); }
  function ouvrirCode(message) {
    saisie = '';
    const pave = $('trPave');
    if (!pave.querySelector('[data-touche]')) {
      const eff = $('trEffacer');
      for (const lettre of TR.ALPHABET_SALON) {
        const b = creer('button', '', lettre);
        b.type = 'button'; b.dataset.touche = lettre;
        b.addEventListener('click', () => taperCode(lettre));
        pave.insertBefore(b, eff.parentNode === pave ? eff : null);
      }
      if (eff.parentNode !== pave) pave.appendChild(eff);
      eff.dataset.touche = 'effacer';
    }
    $('trCodeMessage').textContent = message || '';
    peindreSaisie();
    aller('code');
  }
  function taperCode(t) {
    jouerSon('clic'); demarrerSon();
    if (t === 'effacer') saisie = saisie.slice(0, -1);
    else if (saisie.length < 4 && TR.ALPHABET_SALON.indexOf(t) >= 0) saisie += t;
    $('trCodeMessage').textContent = '';
    peindreSaisie();
    if (saisie.length === 4) {
      const code = saisie;
      saisie = '';
      setTimeout(() => chercherEnLigne('code', { code }), 120);
    }
  }
  window.addEventListener('keydown', (ev) => {
    if (IU.ecran !== 'code') return;
    if (ev.key === 'Backspace') { ev.preventDefault(); taperCode('effacer'); return; }
    const k = (ev.key || '').toUpperCase();
    if (k.length === 1 && TR.ALPHABET_SALON.indexOf(k) >= 0) { ev.preventDefault(); taperCode(k); }
  });

  // --- Événements du moteur temps réel ---------------------------------------------------------
  function surEvenement(e) {
    if (e.type === 'recherche') {
      if (Number.isInteger(e.n) && e.n >= 1) { recherche.n = e.n; if (e.n >= 2) recherche.vu = true; }
      if (Number.isInteger(e.max) && e.max >= 2) recherche.max = e.max;
      recherche.reste = e.reste || 0;
      if (IU.ecran === 'salon') peindreSalle();
    } else if (e.type === 'connexion') {
      if (IU.ecran === 'salon') peindreSalle();
    } else if (e.type === 'debut') {
      clearTimeout(minuterieBilan);
      const enLigne = e.mode !== 'local';
      JEUX.enLigne = enLigne;
      if (!enLigne) { IU.noms = []; IU.humains = []; }
      const cf = partie.s && partie.s.config;
      if (ctx.genre === 'ligne' && cf && aMode(cf.mode)) { ctx.mode = cf.mode; ctx.niveau = cf.niveau >= 1 && cf.niveau <= 3 ? cf.niveau : 2; }
      if (ctx.genre === 'ligne' && !enLigne) { ctx.config = cf; ctx.graine = partie.s.etat.ng; }
      const et = partie.etat;
      IU.pseudosRobots = pseudosDe(et);
      entrerPartie();
      if (window.JEL_APERCU) figerApercu();
      else if (ctx.genre === 'defi' && !enLigne) montrerLecon(ctx.defi);
      if (ctx.genre === 'ligne' && !enLigne && e.raison !== 'choix') toast(T(e.raison === 'seul' || e.raison === 'reseau' ? 'tr.horsLigne' : 'tr.personne'), 'or', 5000);
      if (ctx.genre === 'ligne' && enLigne && !window.JEL_APERCU) { P.stats.parties++; sauver(); }
    } else if (e.type === 'fin') {
      clearTimeout(minuterieBilan);
      const res = e.resultat;
      minuterieBilan = setTimeout(() => bilan(res), 1800);
    } else if (e.type === 'controle') {
      if (JEUX.actif && JEUX.enLigne && e.camp !== JEUX.camp && IU.humains.indexOf(e.camp) >= 0 && e.niveau > 0) {
        // un vrai joueur est parti : un robot prend sa place, sans le dire (il garde son nom)
      }
    } else if (e.type === 'salon') {
      const r = recherche, meme = { code: r.salon, ouvert: r.ouvert, retour: true, mode: r.mode, niveau: r.niveau, carte: r.carte, essai: r.essai + 1 };
      if (r.retour && r.essai >= 4) { ouvrirCode(T('tr.codeInconnu')); }
      else if (e.raison === 'pris' && r.sorte === 'creer') {
        if (r.retour) chercherEnLigne('code', meme);
        else chercherEnLigne('creer', { ouvert: r.ouvert });
      } else if (e.raison === 'inconnu' && r.retour && r.sorte === 'code' && !r.vu) chercherEnLigne('creer', meme);
      else if (r.vu && r.sorte !== 'creer') ouvrirLigne('tr.fermee');
      else if (r.sorte === 'rejoindre') ouvrirLigne('tr.aucune', true);
      else ouvrirCode(T('tr.codeInconnu'));
    } else if (e.type === 'reseau') {
      if (e.ok) montrerEl('reseau', false);
      else { $('reseauTexte').textContent = T(e.qui === 'moi' ? (e.fin ? 'reseau.fin' : 'reseau.moi') : 'reseau.autre', { nom: Number.isInteger(e.camp) ? nomDe(e.camp) : '' }); montrerEl('reseau', true); }
    } else if (e.type === 'info') {
      if (e.code === 'coupe') { toast(T('reseau.coupe'), 'or', 5000); JEUX.enLigne = false; }
      else if (e.code === 'reconnecte') { toast(T('reseau.retour')); montrerEl('reseau', false); JEUX.enLigne = true; }
      else if (e.code === 'reprise') { const et = etatCourant(); if (et) recaler(et.p[JEUX.camp]); }
    }
  }

  // --- Pause ------------------------------------------------------------------------------------
  let retourOptions = 'titre';
  function ouvrirPause() {
    if (!JEUX.actif || IU.ecran === 'pause') return;
    IU.pause = true;
    if (partie && partie.mode === 'local') partie.pause(true);
    relacherTout();
    $('pauseNote').textContent = partie && partie.mode === 'en-ligne' ? T('pause.enLigne') : '';
    $('pauseSon').textContent = T(P.op.son ? 'options.sonOui' : 'options.sonNon');
    aller('pause');
  }
  function reprendre() {
    IU.pause = false;
    if (partie && partie.mode === 'local') partie.pause(false);
    aller('');
    verrouillerPointeur();
  }
  function quitterPartie() {
    clearTimeout(minuterieBilan);
    IU.pause = false;
    quitterJeu();
    if (ctx.genre === 'defi') peindreDefis();
    else if (ctx.genre === 'libre') peindreLibre();
    else if (ctx.genre === 'ligne') ouvrirLigne();
    else allerTitre();
  }
  function toucheEchapMenu() {
    if (IU.ecran === 'lecon') fermerLecon();
    else if (IU.ecran === 'pause') reprendre();
    else if (IU.ecran === 'defis' || IU.ecran === 'libre' || IU.ecran === 'ligne' || IU.ecran === 'options') { if (IU.ecran === 'options' && retourOptions === 'pause') { aller('pause'); return; } sauver(); allerTitre(); }
    else if (IU.ecran === 'brief') peindreDefis();
    else if (IU.ecran === 'code') ouvrirLigne();
  }

  // --- Options ----------------------------------------------------------------------------------
  function peindreOptions() {
    puces('optSens', [1, 2, 3], P.op.sens, (n) => T('options.sens.' + n), (v) => { P.op.sens = v; sauver(); peindreOptions(); });
    puces('optQualite', [-1, 0, 1, 2], P.op.qualite, (q) => T('options.qualite.' + q), (v) => {
      P.op.qualite = v; sauver();
      if (M) { QUALITE.auto = v < 0; QUALITE.niveau = M.qualite(v < 0 ? (TACTILE ? 1 : 2) : v); echelleDepart(); redimensionner(); }
      peindreOptions();
    });
    $('optSon').textContent = T(P.op.son ? 'options.sonOui' : 'options.sonNon');
    $('optInverser').textContent = T(P.op.inverser ? 'options.inverserOui' : 'options.inverserNon');
    $('optVibre').textContent = T(P.op.vibre ? 'options.vibreOui' : 'options.vibreNon');
    const z = $('optEffacer');
    if (!z.firstChild && window.JEL_SAVE && window.JEL_SAVE.boutonEffacer) {
      try { z.appendChild(window.JEL_SAVE.boutonEffacer({ jeu: JEU, onEffacer: () => { carriere = false; chargerProgression({ av: { op: P.op } }); peindreTitre(); } })); } catch (e) { /* rien */ }
    }
  }

  // --- Bilan ---------------------------------------------------------------------------------------
  function bilan(res) {
    const e = etatCourant();
    if (!e || !res) return;
    JEUX.fini = true;
    sortirPointeur();
    const moi = JEUX.camp, monEquipe = e.eq[moi], gagne = res.gagnant === monEquipe;
    const t = $('bilanTitre');
    t.textContent = T(gagne ? 'bilan.gagne' : 'bilan.perdu');
    t.className = gagne ? 'gagne' : 'perdu';
    let sous;
    if (e.rg === O.RG_CPS) {
      const rang = res.classement.indexOf(moi) + 1;
      sous = T('bilan.rang', { r: rang, n: e.p.length, p: O.points(e.p[moi]) });
    } else sous = T('bilan.equipes', { a: res.totaux[0], b: res.totaux[1] });
    $('bilanSous').textContent = sous + ' · ' + T('bilan.raison.' + res.raison);
    peindreTableau(e, $('bilanListe'), true);
    const p = e.p[moi];
    $('bilanNote').textContent = T('bilan.detail', { k: p.k, d: p.d, t: p.ht, b: p.bk });
    montrerEl('bilanEtoiles', ctx.genre === 'defi'); montrerEl('bilanDefis', ctx.genre === 'defi');
    let suite = false;
    if (ctx.genre === 'defi') {
      const n = ctx.defi, D = O.DEFIS[n - 1], et = O.etoilesDefi(e);
      const z = $('bilanEtoiles'); vider(z);
      for (let i = 0; i < 3; i++) { if (i < et) z.appendChild(document.createTextNode('★')); else z.appendChild(creer('i', '', '★')); }
      const l = $('bilanDefis'); vider(l);
      const atteint = (o) => O.objectifAtteint(e, p, o) && (gagne || o[0] !== 'temps');
      // chaque objectif est coché s'il est atteint (les étoiles ne comptent qu'avec la victoire)
      const items = [[T('obj.victoire'), gagne], [texteObjectif(D.e2), atteint(D.e2)], [texteObjectif(D.e3), atteint(D.e3)]];
      items.forEach((x) => l.appendChild(creer('li', x[1] ? 'fait' : '', x[0])));
      if (et > P.et[n - 1]) P.et[n - 1] = et;
      if (gagne && n < NB_DEFIS) P.prochain = Math.max(P.prochain, n + 1);
      if (gagne) jouerSon('etoile');
      suite = gagne && n < NB_DEFIS;
      sauver();
      if (window.FMG) window.FMG.reportEnd({ completed: gagne, level: n });
      if (gagne && tousGagnes()) { if (window.FMG) window.FMG.reportComplete({ stars: totalEtoiles(), maxStars: MAX_ETOILES }); }
    } else {
      P.stats.elims += p.k;
      if (gagne) P.stats.victoires++;
      if (ctx.genre === 'libre') P.stats.parties++;
      sauver();
      if (window.FMG) window.FMG.reportEnd({ completed: gagne, level: O.points(p) });
    }
    jouerSon(gagne ? 'victoire' : 'defaite');
    $('bilanRejouerTexte').textContent = T(ctx.genre === 'ligne' && !ctx.salon ? 'bilan.nouvelle' : 'bilan.rejouer');
    montrerEl('bilanSuite', suite);
    if (suite) $('bilanSuiteTexte').textContent = T('bilan.suite', { n: ctx.defi + 1 });
    JEUX.actif = false;
    aller('bilan');
    try { $(suite ? 'bilanSuite' : 'bilanRejouer').focus({ preventScroll: true }); } catch (er) { /* rien */ }
  }
  function rejouer() {
    quitterJeu();
    if (ctx.genre === 'defi') lancerDefi(ctx.defi);
    else if (ctx.genre === 'libre') lancerLibre();
    else if (ctx.salon) chercherEnLigne('code', { code: ctx.salon, ouvert: ctx.ouvert, retour: true, mode: ctx.mode, niveau: ctx.niveau, carte: ctx.carte });
    else chercherEnLigne('rapide', { mode: ctx.mode, niveau: ctx.niveau, carte: ctx.carte });
  }

  // --- Boutons ---------------------------------------------------------------------------------
  function nouvelleCarriere() {
    const op = Object.assign({}, P.op);
    chargerProgression({ av: { op } });
    carriere = true;
    sauver();
  }
  clic('bJouer', () => {
    if (!window.JEL_SAVE) { carriere = true; peindreDefis(); return; }
    window.JEL_SAVE.reprise({
      jeu: JEU,
      onContinuer: (d) => { chargerProgression(d); carriere = true; peindreDefis(); },
      onNouvelle: () => { nouvelleCarriere(); peindreDefis(); },
      onEffacer: () => { carriere = false; chargerProgression({ av: { op: P.op } }); allerTitre(); },
    });
  });
  clic('bLibre', () => { ouvrirCarriere(); peindreLibre(); });
  clic('bOptions', () => { ouvrirCarriere(); retourOptions = 'titre'; peindreOptions(); aller('options'); });
  clic('defisRetour', () => { sauver(); allerTitre(); });
  clic('briefRetour', () => peindreDefis());
  clic('briefGo', () => lancerDefi(ctx.defi));
  clic('libRetour', () => { sauver(); allerTitre(); });
  clic('libGo', () => lancerLibre());
  clic('trRetour', () => { sauver(); allerTitre(); });
  document.querySelectorAll('[data-act="trMode"]').forEach((b) => b.addEventListener('click', () => { demarrerSon(); jouerSon('clic'); P.ligne.format = b.dataset.f; peindreLigne(); sauver(); }));
  document.querySelectorAll('[data-act="trRegle"]').forEach((b) => b.addEventListener('click', () => { demarrerSon(); jouerSon('clic'); P.ligne.regle = b.dataset.v; peindreLigne(); sauver(); }));
  document.querySelectorAll('[data-act="trNiveau"]').forEach((b) => b.addEventListener('click', () => { demarrerSon(); jouerSon('clic'); const v = Number(b.dataset.v); if (v >= 1 && v <= 3) P.ligne.niveau = v; peindreLigne(); sauver(); }));
  document.querySelectorAll('[data-tr]').forEach((b) => b.addEventListener('click', () => {
    demarrerSon(); jouerSon('clic');
    const a = b.dataset.tr;
    if (a === 'jouer') ouvrirLigne();
    else if (a === 'chercher') chercherEnLigne('rapide');
    else if (a === 'creer') chercherEnLigne('creer', { ouvert: false });
    else if (a === 'ouvrir') chercherEnLigne('creer', { ouvert: true });
    else if (a === 'entrer') chercherEnLigne('rejoindre');
    else if (a === 'rejoindre') ouvrirCode('');
    else if (a === 'robot') { if (partie) partie.jouerRobot(); }
  }));
  clic('trLancer', () => { if (partie) partie.lancer(); });
  clic('trAnnuler', () => { quitterJeu(); ouvrirLigne(); });
  clic('trCodeRetour', () => ouvrirLigne());
  $('trEffacer').addEventListener('click', () => taperCode('effacer'));
  clic('optRetour', () => { sauver(); if (retourOptions === 'pause') aller('pause'); else allerTitre(); });
  clic('optSon', () => { P.op.son = !P.op.son; reglerSon(); sauver(); peindreOptions(); });
  clic('optInverser', () => { P.op.inverser = !P.op.inverser; sauver(); peindreOptions(); });
  clic('optVibre', () => { P.op.vibre = !P.op.vibre; sauver(); peindreOptions(); });
  clic('b-pause', () => ouvrirPause());
  clic('b-reprendre', () => reprendre());
  clic('pauseSon', () => { P.op.son = !P.op.son; reglerSon(); sauver(); $('pauseSon').textContent = T(P.op.son ? 'options.sonOui' : 'options.sonNon'); });
  clic('pauseOptions', () => { retourOptions = 'pause'; peindreOptions(); aller('options'); });
  clic('b-accueil', () => quitterPartie());
  clic('bilanRetour', () => quitterPartie());
  clic('bilanRejouer', () => rejouer());
  clic('bilanSuite', () => { quitterJeu(); ouvrirBrief(ctx.defi + 1); });
  clic('bEquipe', () => { const e = etatCourant(); if (e && e.ph === 0) partie.ordre([O.O_EQUIPE, 1 - (e.eq[JEUX.camp] & 1)]); });
  $('bTableau').addEventListener('click', () => { IU.tableau = !IU.tableau; });
