
  // --- En ligne : choix, partie rapide, partie privée, salle d'attente, manches, podium ----------
  const LIGNE = { places: 4, n: 1, max: 4, reste: 0, prive: false, rejouer: 0, dernierN: 0, raison: '' };

  function modeChoisi() { return SIM.modes[JEUX.mode] ? JEUX.mode : 'ffa4'; }
  function placesDuMode() { return SIM.modes[modeChoisi()].equipes.length; }

  // Écran de choix : 4 ou 8 dragonneaux, île, force des robots.
  function ouvrirLigne() {
    audioPret();
    const puces = (id, act, choix, actuel, libelle) => {
      const z = $(id);
      z.textContent = '';
      for (const v of choix) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'puce';
        b.dataset.act = act; b.dataset.v = String(v);
        b.textContent = libelle(v);
        b.setAttribute('aria-pressed', String(v) === String(actuel) ? 'true' : 'false');
        b.addEventListener('click', () => {
          SON.clic();
          if (act === 'trMode') JEUX.mode = v; else if (act === 'trCarte') JEUX.carte = v; else JEUX.robots = v;
          for (const x of z.children) x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
        });
        z.appendChild(b);
      }
    };
    puces('tr-modes', 'trMode', Object.keys(SIM.modes), modeChoisi(), (m) => tr('mode.' + m));
    puces('tr-cartes', 'trCarte', ['*'].concat(O.NOMS_CARTES), JEUX.carte, (c) => tr(c === '*' ? 'carte.hasard' : 'carte.' + c));
    puces('tr-niveaux', 'trNiveau', [1, 2, 3], JEUX.robots, (n) => tr('robots.' + n));
    montrer('ligne');
  }

  function configChoisie() {
    const c = { mode: modeChoisi(), niveau: JEUX.robots, noms: 1 };
    if (JEUX.carte !== '*') c.carte = JEUX.carte;
    return c;
  }

  // Recherche (partie rapide), ou partie privée : code = code du salon, creer = l'ouvrir.
  function chercherPartie(code, creer) {
    audioPret();
    JEUX.contexte = 'ligne';
    JEUX.code = code || ''; JEUX.creer = !!creer;
    JEUX.noms = []; JEUX.humains = []; JEUX.nomsSalon = []; JEUX.moiSalon = -1;
    LIGNE.places = placesDuMode(); LIGNE.n = 1; LIGNE.max = LIGNE.places; LIGNE.reste = 0; LIGNE.prive = !!code; LIGNE.dernierN = 1;
    const config = configChoisie();
    if (code) { config.salon = code; if (creer) config.creer = 1; }
    const graine = (Math.random() * 0x7fffffff) >>> 0;
    const repli = { graine, config: TR.configMode(SIM, { mode: config.mode, carte: config.carte, niveau: config.niveau }, 1, graine), camp: 0 };
    O.sorties.length = 0;
    $('salon-titre').textContent = tr(code ? (creer ? 'salon.titrePrive' : 'salon.titreInvite') : 'salon.titre');
    $('salon-code').classList.toggle('cache', !(code && creer));
    $('trCode').textContent = code && creer ? code : '';
    $('trLancer').classList.add('hidden');
    $('trReste').textContent = '';
    majSalon();
    montrer('salon');
    partie.chercher({ config, repli });
  }

  function creerPrive() {
    JEUX.essaisCode = 0; LIGNE.rejouer = 0;
    chercherPartie(TR.codeSalon(), true);
  }

  // Salle d'attente : vrais joueurs réunis, robots aux places restantes.
  function majSalon() {
    const z = $('places'), N = LIGNE.places, n = clamp(LIGNE.n || 1, 1, N);
    z.textContent = '';
    const noms = JEUX.nomsSalon || [], moi = JEUX.moiSalon >= 0 ? JEUX.moiSalon : 0;
    for (let i = 0; i < N; i++) {
      const li = document.createElement('li');
      const humain = i < n;
      li.className = humain ? (i === moi ? 'moi' : '') : 'robot';
      if (humain && i >= LIGNE.dernierN) li.classList.add('arrive');
      li.appendChild(pastille(humain ? COULEURS[i] : '#5b4a6b'));
      const nm = document.createElement('span'); nm.className = 'nm';
      if (humain) nm.textContent = i === moi ? tr('toi') : (typeof noms[i] === 'string' && noms[i] ? noms[i] : tr('joueur', { n: nombre(i + 1) }));
      else nm.textContent = tr('salon.robot', { nom: tr('dragon.' + i) });
      li.appendChild(nm);
      z.appendChild(li);
    }
    if (n > LIGNE.dernierN && LIGNE.dernierN) SON.arrive();
    LIGNE.dernierN = n;
    $('trJoueurs').textContent = tr(n > 1 ? 'salon.joueurs' : 'salon.seul', { n: nombre(n), max: nombre(N) });
    const lancer = $('trLancer');
    lancer.textContent = tr('salon.lancer', { n: nombre(n) });
    lancer.classList.toggle('hidden', n < 2);
    let reste;
    if (LIGNE.prive) reste = JEUX.creer ? tr('salon.restePrive') : tr('salon.resteInvite');
    else reste = tr('salon.reste', { s: nombre(Math.ceil(LIGNE.reste / 1000)) });
    $('trReste').textContent = reste;
  }

  // Pavé du code de salon (touches à l'écran et clavier).
  function ouvrirCode(message) {
    JEUX.saisie = '';
    const pave = $('pave');
    if (!pave.children.length) {
      for (const lettre of TR.ALPHABET_SALON) {
        const b = document.createElement('button'); b.type = 'button'; b.dataset.touche = lettre; b.textContent = lettre;
        b.addEventListener('click', () => toucheCode(lettre));
        pave.appendChild(b);
      }
      const eff = document.createElement('button'); eff.type = 'button'; eff.className = 'large'; eff.dataset.touche = 'effacer';
      eff.textContent = '⌫'; eff.setAttribute('aria-label', tr('code.effacer'));
      eff.addEventListener('click', () => toucheCode('effacer'));
      pave.appendChild(eff);
    }
    $('trCodeMessage').textContent = message || '';
    majCases();
    montrer('code');
  }
  function majCases() {
    const z = $('code-cases');
    z.textContent = '';
    for (let i = 0; i < 4; i++) { const c = document.createElement('i'); c.textContent = JEUX.saisie[i] || ''; z.appendChild(c); }
  }
  function toucheCode(t) {
    SON.clic();
    if (t === 'effacer') JEUX.saisie = JEUX.saisie.slice(0, -1);
    else if (JEUX.saisie.length < 4 && TR.ALPHABET_SALON.indexOf(t) >= 0) JEUX.saisie += t;
    $('trCodeMessage').textContent = '';
    majCases();
    if (JEUX.saisie.length === 4) {
      const code = JEUX.saisie;
      JEUX.saisie = '';
      LIGNE.rejouer = 0;
      setTimeout(() => chercherPartie(code, false), 120);
    }
  }
  window.addEventListener('keydown', (ev) => {
    if (JEUX.ecran !== 'code') return;
    if (ev.key === 'Backspace') { ev.preventDefault(); toucheCode('effacer'); return; }
    if (ev.key === 'Escape') { ev.preventDefault(); ouvrirLigne(); return; }
    const k = (ev.key || '').toUpperCase();
    if (k.length === 1 && TR.ALPHABET_SALON.indexOf(k) >= 0) { ev.preventDefault(); toucheCode(k); }
  });

  // Pseudos envoyés par le lanceur (messages jel-tr « attente » et « trouve »), jamais du texte libre.
  function pseudo(x) { return typeof x === 'string' ? x.replace(/[\u0000-\u001f]/g, '').slice(0, 24) : ''; }
  window.addEventListener('message', (ev) => {
    if (ev.source !== window.parent) return;
    const d = ev.data;
    if (!d || d.type !== 'jel-tr') return;
    if (d.etat === 'trouve' && Array.isArray(d.humains)) JEUX.humains = d.humains.filter((c) => Number.isInteger(c) && c >= 0 && c < 8);
    if (!Array.isArray(d.noms)) return;
    if (d.etat === 'attente') {
      JEUX.nomsSalon = d.noms.map(pseudo);
      if (Number.isInteger(d.moi)) JEUX.moiSalon = d.moi;
      if (JEUX.ecran === 'salon') majSalon();
    } else if (d.etat === 'trouve') {
      JEUX.noms = d.noms.map(pseudo);
      HUD.sig = '';
    }
  });

  // --- Événements de la partie (solo comme en ligne) ---------------------------------------
  function surEvenement(ev) {
    if (JEUX.contexte === 'titre') return;
    switch (ev.type) {
      case 'recherche':
        LIGNE.reste = ev.reste;
        if (Number.isInteger(ev.n)) LIGNE.n = ev.n;
        if (Number.isInteger(ev.max)) LIGNE.max = ev.max;
        if (JEUX.ecran === 'salon') majSalon();
        break;
      case 'connexion':
        $('trReste').textContent = tr('salon.connexion');
        $('trLancer').classList.add('hidden');
        break;
      case 'debut':
        if (JEUX.contexte === 'ligne') debutLigne(ev);
        break;
      case 'controle':
        if (JEUX.contexte === 'ligne' && partie.mode === 'en-ligne' && ev.camp !== JEUX.camp) {
          const e = partie.etat;
          toast(tr(ev.niveau > 0 ? 'ligne.parti' : 'ligne.revenu', { nom: e ? nomDe(ev.camp, e) : '' }));
          HUD.sig = '';
        }
        break;
      case 'reseau':
        majReseau(ev);
        break;
      case 'salon':
        surSalonRefuse(ev.raison);
        break;
      case 'fin':
        if (JEUX.contexte === 'solo') finNiveau(ev.resultat);
        else finMatch(ev.resultat);
        break;
      default: break;
    }
  }

  function debutLigne(ev) {
    JEUX.camp = partie.camp;
    if (ev.mode === 'local') { JEUX.noms = []; JEUX.humains = []; if (ev.raison === 'personne') toast(tr('ligne.personne')); else if (ev.raison === 'seul' || ev.raison === 'reseau') toast(tr('ligne.horsLigne')); }
    entrerJeu();
    regarderDepart();
  }

  // Partie privée refusée : code inconnu ou déjà pris.
  function surSalonRefuse(raison) {
    if (LIGNE.rejouer && LIGNE.rejouer < 5) {
      // « Rejouer » une partie privée : le premier revenu rouvre le salon, les autres le rejoignent.
      LIGNE.rejouer++;
      chercherPartie(JEUX.code, raison === 'inconnu');
      return;
    }
    if (raison === 'pris' && JEUX.creer && JEUX.essaisCode < 6) { JEUX.essaisCode++; chercherPartie(TR.codeSalon(), true); return; }
    ouvrirCode(tr(raison === 'pris' ? 'code.pris' : 'code.inconnu'));
  }

  function majReseau(ev) {
    const z = $('reseau');
    if (ev.ok) { z.classList.add('cache'); return; }
    let cle;
    if (ev.fin) cle = 'reseau.fin';
    else if (ev.qui === 'moi') cle = 'reseau.moi';
    else cle = 'reseau.autre';
    const e = partie.etat;
    $('reseauTexte').textContent = tr(cle, { nom: e && Number.isInteger(ev.camp) ? nomDe(ev.camp, e) : '' });
    z.classList.remove('cache');
    if (ev.fin) setTimeout(() => z.classList.add('cache'), 4000);
  }

  // Classement entre deux manches (6 s).
  function afficherClassement(e) {
    const ids = O.classer(e), z = $('classement-liste');
    z.textContent = '';
    let gagnant = -1;
    for (let i = 0; i < e.n; i++) if (e.f[i].rg === 1) { gagnant = i; break; }
    $('classement-titre').textContent = gagnant === JEUX.camp ? tr('classement.toi', { r: nombre(e.r) }) : gagnant >= 0 ? tr('classement.gagne', { r: nombre(e.r), nom: nomDe(gagnant, e) }) : tr('classement.fin', { r: nombre(e.r) });
    const rangs = O.rangsFinaux(e, ids);
    for (const i of ids) {
      const f = e.f[i], li = document.createElement('li');
      if (i === JEUX.camp) li.className = 'moi';
      const rg = document.createElement('span'); rg.className = 'rg'; rg.textContent = nombre(rangs[i]);
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = nomDe(i, e);
      const gain = document.createElement('span'); gain.className = 'gain'; gain.textContent = '+' + nombre(e.n - f.rg);
      const tot = document.createElement('span'); tot.className = 'tot'; tot.textContent = nombre(f.p);
      li.append(rg, pastille(COULEURS[i]), nm, gain, tot);
      z.appendChild(li);
    }
    $('classement-suite').textContent = tr('classement.suite', { r: nombre(e.r + 1), mx: nombre(e.mx) });
    const m = $('classement-minuteur');
    m.style.transition = 'none'; m.style.transform = 'scaleX(1)';
    void m.offsetWidth;
    m.style.transition = 'transform ' + (C.entreManches * 0.05) + 's linear'; m.style.transform = 'scaleX(0)';
    $('elimine').classList.add('cache');
    libererVerrou();
    oublierCommandes();
    montrer('classement');
  }

  // Fin du match : podium.
  function finMatch(res) {
    if (JEUX.fini || !res) return;
    JEUX.fini = true;
    const e = partie.etat, moi = JEUX.camp;
    const ordre = Array.isArray(res.ordre) ? res.ordre : O.classer(e), rangs = res.rangs || O.rangsFinaux(e, ordre);
    const premier = res.gagnant === moi;
    if (window.FMG) window.FMG.reportEnd({ completed: premier, level: e.f[moi] ? e.f[moi].p : 0 });
    if (premier) SON.victoire(); else SON.defaite();
    libererVerrou();
    oublierCommandes();
    setTimeout(() => montrerPodium(e, res, ordre, rangs), 900);
  }

  function montrerPodium(e, res, ordre, rangs) {
    if (JEUX.contexte !== 'ligne') return;
    const moi = JEUX.camp;
    $('podium-titre').textContent = res.gagnant === moi ? tr('podium.toi') : res.gagnant >= 0 ? tr('podium.gagne', { nom: nomDe(res.gagnant, e) }) : tr('podium.egalite');
    const m = $('podium-marches');
    m.textContent = '';
    for (const place of [2, 1, 3]) {
      const i = ordre[place - 1];
      if (i === undefined) continue;
      const d = document.createElement('div'); d.className = 'marche p' + place;
      const nom = document.createElement('div'); nom.className = 'nom'; nom.textContent = nomDe(i, e);
      const bloc = document.createElement('div'); bloc.className = 'bloc'; bloc.textContent = nombre(rangs[i]);
      d.append(pastille(COULEURS[i]), nom, bloc);
      m.appendChild(d);
    }
    const l = $('podium-liste');
    l.textContent = '';
    for (const i of ordre) {
      const li = document.createElement('li');
      if (i === moi) li.className = 'moi';
      const rg = document.createElement('span'); rg.className = 'rg'; rg.textContent = nombre(rangs[i]);
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = nomDe(i, e);
      const vm = document.createElement('span'); vm.className = 'gain'; vm.textContent = e.f[i].vm ? tr('podium.manches', { n: nombre(e.f[i].vm) }) : '';
      const tot = document.createElement('span'); tot.className = 'tot'; tot.textContent = nombre(e.f[i].p);
      li.append(rg, pastille(COULEURS[i]), nm, vm, tot);
      l.appendChild(li);
    }
    const f = e.f[moi];
    $('podium-detail').textContent = tr('podium.detail', { r: nombre(rangs[moi]), n: nombre(e.n), p: nombre(f.p), t: nombre(f.el) });
    montrer('podium');
  }

  // « Rejouer » : nouvelle recherche, même mode et même île (même code pour une partie privée).
  function rejouer() {
    if (partie) partie.quitter();
    JEUX.fini = false;
    if (JEUX.code) { LIGNE.rejouer = 1; chercherPartie(JEUX.code, false); }
    else chercherPartie('', false);
  }

  // Éliminé pendant une manche : « Regarder la suite » ou « Quitter la partie ».
  function majElimine(e) {
    const z = $('elimine');
    const f = e.f[JEUX.camp];
    let debout = 0;
    for (let i = 0; i < e.n; i++) if (e.f[i].v) debout++;
    const montre = JEUX.contexte === 'ligne' && JEUX.ecran === 'jeu' && e.ph === 1 && f && !f.v && debout >= 2 && !JEUX.regarde;
    z.classList.toggle('cache', !montre);
    if (e.ph !== 1 || (f && f.v)) JEUX.regarde = false;
  }

  function brancherLigne() {
    for (const b of document.querySelectorAll('[data-tr]')) {
      b.addEventListener('click', () => {
        SON.clic();
        const a = b.dataset.tr;
        if (a === 'jouer') ouvrirLigne();
        else if (a === 'chercher') { LIGNE.rejouer = 0; chercherPartie('', false); }
        else if (a === 'creer') creerPrive();
        else if (a === 'rejoindre') ouvrirCode('');
        else if (a === 'robot') { if (partie) partie.jouerRobot(); }
      });
    }
    clic('trLancer', () => { SON.clic(); if (partie) partie.lancer(); });
    clic('salon-annuler', () => { SON.clic(); if (partie) partie.quitter(); JEUX.contexte = 'titre'; ouvrirLigne(); });
    clic('code-retour', () => { SON.clic(); ouvrirLigne(); });
    clic('ligne-retour', () => { SON.clic(); afficherTitre(); });
    clic('podium-rejouer', () => { SON.clic(); rejouer(); });
    clic('podium-accueil', () => { SON.clic(); if (partie) partie.quitter(); afficherTitre(); });
    clic('b-regarder', () => { SON.clic(); JEUX.regarde = true; $('elimine').classList.add('cache'); });
    clic('b-quitter-elimine', () => { SON.clic(); quitterPartie(); });
  }
