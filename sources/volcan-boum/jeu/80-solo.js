
  // --- Parcours solo : 20 niveaux, une nouveauté tous les deux niveaux -------------------------
  // Nouveauté de chaque niveau impair (le niveau pair suivant la reprend avec plus d'adversaires).
  const NOUVEAUTES = { 1: 'tuto', 3: 'melee', 5: 'eruption', 7: 'crete', 9: 'grosses', 11: 'double', 13: 'maree', 15: 'dalles', 17: 'gruyere', 19: 'tout' };
  function nouveauteDe(n) { return NOUVEAUTES[n] || NOUVEAUTES[n - 1] || 'tuto'; }

  function afficherTitre() {
    JEUX.contexte = 'titre';
    JEUX.pause = false;
    $('hud').classList.add('cache');
    $('elimine').classList.add('cache');
    $('reseau').classList.add('cache');
    libererVerrou();
    oublierCommandes();
    const t = totalEtoiles();
    $('titre-etoiles').textContent = t ? tr('titre.etoiles', { n: nombre(t), max: nombre(MAX_ETOILES) }) : '';
    montrer('titre');
    demarrerDemo();
  }

  function ouvrirNiveaux() {
    const g = $('grille-niveaux');
    g.textContent = '';
    for (let n = 1; n <= NB_NIVEAUX; n++) {
      const b = document.createElement('button');
      b.type = 'button';
      const ouvert = n <= debloque;
      b.className = 'case-niveau' + (ouvert ? '' : ' fermee') + (n === debloque && !etoiles[n - 1] ? ' nouveau' : '');
      b.disabled = !ouvert;
      const num = document.createElement('span'); num.textContent = nombre(n); b.appendChild(num);
      const et = document.createElement('span'); et.className = 'et';
      et.textContent = '★'.repeat(etoiles[n - 1]) + '☆'.repeat(3 - etoiles[n - 1]);
      b.appendChild(et);
      if (NOUVEAUTES[n] && n > 1) { const nv = document.createElement('span'); nv.className = 'nv'; nv.textContent = tr('niveaux.nouveau'); b.appendChild(nv); }
      b.setAttribute('aria-label', tr('niveaux.aria', { n: nombre(n), e: nombre(etoiles[n - 1]) }) + (ouvert ? '' : ' · ' + tr('niveaux.ferme')));
      b.addEventListener('click', () => { SON.clic(); ouvrirIntro(n); });
      g.appendChild(b);
    }
    $('niveaux-etoiles').textContent = tr('titre.etoiles', { n: nombre(totalEtoiles()), max: nombre(MAX_ETOILES) });
    montrer('niveaux');
  }

  // Bouton « Jouer » : reprise au dernier niveau atteint (fenêtre « Continuer » de la sauvegarde).
  function jouer() {
    audioPret();
    SON.clic();
    const ouvrir = (n) => ouvrirIntro(clamp(n, 1, NB_NIVEAUX));
    let montre = false;
    try {
      if (window.JEL_SAVE && window.JEL_SAVE.reprise) {
        montre = window.JEL_SAVE.reprise({
          jeu: JEU,
          onContinuer: (d) => { chargerProgression(); ouvrir(d && Number.isInteger(d.niveau) ? d.niveau : debloque); },
          onNouvelle: () => ouvrir(montre ? 1 : debloque),
          onEffacer: () => { chargerProgression(); majSon(); ouvrir(1); },
        });
      }
    } catch (e) { montre = false; }
    if (!montre && !(window.JEL_SAVE && window.JEL_SAVE.reprise)) ouvrir(debloque);
  }

  // Présentation d'un niveau : nouveauté animée, adversaires, étoiles.
  function ouvrirIntro(n) {
    JEUX.introNiveau = n;
    const N = O.NIVEAUX[n - 1], nv = nouveauteDe(n), premier = !!NOUVEAUTES[n];
    $('intro-titre').textContent = tr('intro.titre', { n: nombre(n) });
    $('intro-image').innerHTML = illustration(nv);
    $('intro-texte').textContent = (premier ? tr('nouveau.' + nv) : tr('intro.suite', { nom: tr('nom.' + nv) })) + ' ' + tr('intro.adversaires', { n: nombre(N.n - 1) });
    const et = $('intro-etapes');
    et.textContent = '';
    const etapes = n === 1 ? ['etape.bouge', 'etape.ramasse', 'etape.lance'] : ['etape.but'];
    etapes.push('etape.etoiles');
    etapes.forEach((cle, i) => {
      const d = document.createElement('div'); d.className = 'etape';
      const nu = document.createElement('span'); nu.className = 'num'; nu.textContent = cle === 'etape.etoiles' ? '★' : nombre(i + 1);
      const p = document.createElement('p'); p.textContent = tr(cle + (cle === 'etape.bouge' || cle === 'etape.lance' ? (JEUX.tactile ? '.doigt' : '.clavier') : ''));
      d.append(nu, p); et.appendChild(d);
    });
    const go = $('intro-go');
    go.classList.remove('hidden');
    go.onclick = () => { SON.clic(); lancerNiveau(n); };
    $('intro-retour').onclick = () => { SON.clic(); ouvrirNiveaux(); };
    montrer('intro');
  }

  function ouvrirRegles() {
    JEUX.introNiveau = 0;
    $('intro-titre').textContent = tr('regles.titre');
    $('intro-image').innerHTML = illustration('tuto');
    $('intro-texte').textContent = tr('regles.texte');
    const et = $('intro-etapes');
    et.textContent = '';
    ['etape.bouge', 'etape.ramasse', 'etape.lance', 'regles.chute', 'regles.manches'].forEach((cle, i) => {
      const d = document.createElement('div'); d.className = 'etape';
      const nu = document.createElement('span'); nu.className = 'num'; nu.textContent = nombre(i + 1);
      const p = document.createElement('p'); p.textContent = tr(cle + (cle === 'etape.bouge' || cle === 'etape.lance' ? (JEUX.tactile ? '.doigt' : '.clavier') : ''));
      d.append(nu, p); et.appendChild(d);
    });
    $('intro-go').classList.add('hidden');
    $('intro-retour').onclick = () => { SON.clic(); afficherTitre(); };
    montrer('intro');
  }

  // --- Une partie solo -------------------------------------------------------------------
  function entrerJeu() {
    $('hud').classList.remove('cache');
    $('elimine').classList.add('cache');
    HUD.sig = ''; HUD.consigne = '';
    JEUX.pause = false; JEUX.fini = false; JEUX.regarde = false;
    VUE.tPlus = 0;
    CAM.pose = null; CAM.mode = 'jeu';
    oublierCommandes();
    montrer(null);
    majAideClavier();
    placerCarte();
  }

  function lancerNiveau(n) {
    audioPret();
    JEUX.contexte = 'solo';
    JEUX.niveau = n;
    JEUX.camp = 0;
    JEUX.noms = []; JEUX.humains = [];
    JEUX.tuto = n === 1 ? 1 : 0;
    JEUX.tutoFait = { bouge: false, ramasse: false, lance: false, lanceA: 0 };
    O.sorties.length = 0;
    const graine = window.JEL_APERCU ? 7000 + n : (Math.random() * 0x7fffffff) >>> 0;
    entrerJeu();
    partie.local({ graine, config: O.configSolo(n), camp: 0 });
    regarderDepart();
    enregistrer(Math.max(n, 1));
  }

  // La caméra se place derrière mon dragonneau, tourné vers le centre de l'île.
  function regarderDepart() {
    const e = partie.etat;
    if (!e || !e.f) return;
    const f = e.f[JEUX.camp];
    CAM.yaw = f.d / 64 * Math.PI * 2;
    CAM.x = f.x / U; CAM.z = f.y / U;
  }

  function basculerPause() {
    if (JEUX.contexte === 'titre' || JEUX.fini) return;
    if (JEUX.ecran === 'pause') {
      JEUX.pause = false;
      if (partie && JEUX.contexte === 'solo') partie.pause(false);
      if (partie && partie.mode === 'local' && JEUX.contexte === 'ligne') partie.pause(false);
      montrer(null);
      return;
    }
    if (JEUX.ecran !== 'jeu') return;
    JEUX.pause = true;
    libererVerrou();
    oublierCommandes();
    const enLigne = partie && partie.mode === 'en-ligne';
    if (partie && !enLigne) partie.pause(true);
    $('pause-info').textContent = enLigne ? tr('pause.enLigne') : JEUX.contexte === 'solo' ? tr('intro.titre', { n: nombre(JEUX.niveau) }) : '';
    $('b-recommencer').classList.toggle('hidden', JEUX.contexte !== 'solo');
    montrer('pause');
  }

  function quitterPartie() {
    JEUX.pause = false;
    if (partie) partie.quitter();
    if (JEUX.contexte === 'solo') ouvrirNiveaux();
    else afficherTitre();
  }

  // Fin d'un niveau : la chute ou la victoire se voit un instant, puis le bilan.
  function finNiveau(res) {
    if (JEUX.fini) return;
    JEUX.fini = true;
    const n = JEUX.niveau, gagne = res && res.gagnant === 0, et = gagne ? res.etoiles : 0;
    if (gagne) {
      etoiles[n - 1] = Math.max(etoiles[n - 1], et);
      debloque = Math.max(debloque, Math.min(NB_NIVEAUX, n + 1));
      enregistrer(Math.min(NB_NIVEAUX, n + 1));
      if (window.FMG) window.FMG.reportEnd({ completed: true, level: n });
      if (tousGagnes() && window.FMG) window.FMG.reportComplete({ stars: totalEtoiles(), maxStars: MAX_ETOILES });
      annoncer(tr('annonce.gagne'), false, 1500);
      SON.victoire();
    } else {
      if (window.FMG) window.FMG.reportEnd({ completed: false, level: n });
      SON.defaite();
    }
    libererVerrou();
    oublierCommandes();
    setTimeout(() => montrerBilan(n, gagne, et, res), gagne ? 1300 : 1500);
  }

  function montrerBilan(n, gagne, et, res) {
    if (JEUX.contexte !== 'solo') return;
    $('bilan-titre').textContent = gagne ? (n === NB_NIVEAUX && tousGagnes() ? tr('bilan.fini') : tr('bilan.gagne')) : tr('bilan.perdu');
    const z = $('bilan-etoiles');
    z.textContent = '';
    for (let i = 0; i < 3; i++) {
      const s = document.createElement('span');
      s.textContent = '★';
      if (i < et) { s.className = 'pleine'; s.style.animationDelay = (0.15 + i * 0.25) + 's'; }
      z.appendChild(s);
    }
    z.setAttribute('aria-label', tr('bilan.etoilesAria', { n: nombre(et) }));
    const souffles = res ? res.souffles || 0 : 0;
    let detail;
    if (gagne) detail = souffles === 0 ? tr('bilan.parfait') : tr('bilan.souffles', { n: nombre(souffles) });
    else detail = tr('bilan.rang', { r: nombre(res && res.rang ? res.rang : 2), n: nombre(partie.etat ? partie.etat.n : 2) }) + ' ' + tr('bilan.conseil.' + ((n + (res && res.rang || 0)) % 4));
    if (gagne && et < 3) detail += ' ' + tr('bilan.etoilesAide');
    $('bilan-detail').textContent = detail;
    const bb = $('bilan-boutons');
    bb.textContent = '';
    const bouton = (cle, cls, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.textContent = tr(cle); b.addEventListener('click', () => { SON.clic(); f(); }); bb.appendChild(b); return b; };
    if (gagne && n < NB_NIVEAUX) bouton('bilan.suivant', 'principal', () => ouvrirIntro(n + 1));
    bouton(gagne ? 'bilan.rejouer' : 'bilan.reessayer', gagne && n < NB_NIVEAUX ? 'second' : 'principal', () => lancerNiveau(n));
    bouton('bilan.niveaux', 'petit', () => { partie.quitter(); ouvrirNiveaux(); });
    montrer('bilan');
  }

  // --- Illustrations animées des nouveautés (SVG) ------------------------------------------
  function illustration(id) {
    const C1 = COULEURS[0], C2 = COULEURS[1], C3 = COULEURS[2], C4 = COULEURS[3];
    const dragon = (x, y, c, extra) => '<g transform="translate(' + x + ' ' + y + ')">' + (extra || '') + '<ellipse cx="0" cy="6" rx="12" ry="4" fill="#000" opacity=".3"/><circle r="11" fill="' + c + '"/><circle cx="-4" cy="-3" r="3" fill="#fff"/><circle cx="4" cy="-3" r="3" fill="#fff"/><circle cx="-4" cy="-2" r="1.4" fill="#120812"/><circle cx="4" cy="-2" r="1.4" fill="#120812"/><path d="M-7 -9 L-9 -17 L-3 -10 M7 -9 L9 -17 L3 -10" fill="#fff1d6"/></g>';
    const bombe = (x, y, r) => '<g transform="translate(' + x + ' ' + y + ')"><circle r="' + (r || 6) + '" fill="#241a26" stroke="#ff7a1a" stroke-width="1.5"/><circle cx="' + (r || 6) * 0.7 + '" cy="' + -(r || 6) * 1.1 + '" r="2" fill="#ffe066"><animate attributeName="r" values="1.5;3;1.5" dur=".4s" repeatCount="indefinite"/></circle></g>';
    const ile = (rx, ry, trou) => '<ellipse cx="160" cy="100" rx="' + rx + '" ry="' + ry + '" fill="#6b5462" stroke="#ff7a1a" stroke-width="3"/>' + (trou ? '<ellipse cx="160" cy="100" rx="' + trou[0] + '" ry="' + trou[1] + '" fill="#c43b10" stroke="#ff7a1a" stroke-width="3"/>' : '');
    const fond = '<rect width="320" height="180" fill="#2a0d14"/><rect width="320" height="180" fill="url(#lv)"/>';
    const defs = '<defs><radialGradient id="lv" cx="50%" cy="60%" r="70%"><stop offset="0" stop-color="#ff7a1a" stop-opacity=".55"/><stop offset="1" stop-color="#3a0a10" stop-opacity="0"/></radialGradient></defs>';
    // une bombe lancée de (x0,y0) vers (x1,y1) : marqueur qui se remplit, explosion, cratère
    const lancer = (x0, y0, x1, y1, c, debut, r) => {
      r = r || 16;
      const d = (debut || 0) + 's', mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 55;
      return '<g><circle cx="' + x1 + '" cy="' + y1 + '" r="' + r + '" fill="none" stroke="' + c + '" stroke-width="2.5" opacity="0"><animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.05;.4;.42;1" dur="3s" begin="' + d + '" repeatCount="indefinite"/></circle>' +
        '<circle cx="' + x1 + '" cy="' + y1 + '" r="0" fill="' + c + '" opacity=".4"><animate attributeName="r" values="0;' + r + ';0;0" keyTimes="0;.4;.41;1" dur="3s" begin="' + d + '" repeatCount="indefinite"/></circle>' +
        '<circle r="5" fill="#241a26" stroke="#ff7a1a" stroke-width="1.5" opacity="0"><animateMotion path="M' + x0 + ' ' + y0 + ' Q' + mx + ' ' + my + ' ' + x1 + ' ' + y1 + '" keyPoints="0;1;1" keyTimes="0;.4;1" calcMode="linear" dur="3s" begin="' + d + '" repeatCount="indefinite"/><animate attributeName="opacity" values="1;1;0;0" keyTimes="0;.4;.41;1" dur="3s" begin="' + d + '" repeatCount="indefinite"/></circle>' +
        '<circle cx="' + x1 + '" cy="' + y1 + '" r="0" fill="#ffd27a" opacity="0"><animate attributeName="r" values="0;0;' + (r * 1.6) + ';' + (r * 1.6) + '" keyTimes="0;.4;.55;1" dur="3s" begin="' + d + '" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0;.9;0;0" keyTimes="0;.4;.42;.6;1" dur="3s" begin="' + d + '" repeatCount="indefinite"/></circle>' +
        '<circle cx="' + x1 + '" cy="' + y1 + '" r="' + r + '" fill="#c43b10" opacity="0"><animate attributeName="opacity" values="0;0;1;1" keyTimes="0;.42;.45;1" dur="3s" begin="' + d + '" repeatCount="indefinite"/></circle></g>';
    };
    let corps = '';
    switch (id) {
      case 'tuto':
        corps = ile(140, 62) +
          '<g>' + bombe(0, 0) + '<animateMotion path="M150 120 L150 120 L118 104 L118 104" keyTimes="0;.25;.4;1" dur="3s" repeatCount="indefinite"/></g>' +
          '<g><animateMotion path="M80 112 L150 120 L150 120 L118 112" keyTimes="0;.25;.4;1" dur="3s" repeatCount="indefinite"/>' + dragon(0, 0, C1) + '</g>' +
          lancer(118, 100, 228, 92, C1, 0, 18) + dragon(232, 86, C2);
        break;
      case 'melee':
        corps = ile(140, 62) + dragon(90, 80, C1) + dragon(230, 78, C2) + dragon(110, 130, C3) + dragon(212, 128, C4) +
          lancer(90, 80, 212, 124, C1, 0) + lancer(230, 78, 110, 126, C2, 1) + lancer(110, 130, 228, 76, C3, 2);
        break;
      case 'eruption':
        corps = ile(140, 62, [42, 18]) + dragon(80, 104, C1) + dragon(240, 104, C2) +
          '<circle cx="160" cy="100" r="10" fill="#ffb347"><animate attributeName="r" values="6;14;6" dur="1s" repeatCount="indefinite"/></circle>' +
          lancer(160, 96, 92, 120, COULEUR_VOLCAN, 0, 20) + lancer(160, 96, 232, 80, COULEUR_VOLCAN, 1.5, 20);
        break;
      case 'crete':
        corps = ile(140, 62, [112, 44]) + dragon(40, 104, C1) + dragon(280, 96, C2) + lancer(40, 104, 270, 120, C1, 0);
        break;
      case 'grosses':
        corps = ile(140, 62) + dragon(80, 104, C1, '<g transform="translate(0 -24)">' + bombe(0, 0, 9) + '</g>') + dragon(232, 96, C2) + lancer(80, 104, 224, 96, C1, 0, 30);
        break;
      case 'double':
        corps = '<ellipse cx="160" cy="100" rx="150" ry="70" fill="#6b5462" stroke="#ff7a1a" stroke-width="3"/><ellipse cx="160" cy="100" rx="118" ry="52" fill="#c43b10" stroke="#ff7a1a" stroke-width="3"/><ellipse cx="160" cy="100" rx="64" ry="28" fill="#6b5462" stroke="#ff7a1a" stroke-width="3"/><ellipse cx="160" cy="100" rx="22" ry="9" fill="#c43b10"/>' +
          '<rect x="216" y="94" width="64" height="12" fill="#6b5462"/><rect x="40" y="94" width="64" height="12" fill="#6b5462"/><rect x="154" y="30" width="12" height="44" fill="#6b5462"/><rect x="154" y="126" width="12" height="44" fill="#6b5462"/>' +
          '<g>' + dragon(0, 0, C1) + '<animateMotion path="M262 100 L200 100 L262 100" dur="3s" repeatCount="indefinite"/></g>' + dragon(120, 112, C2);
        break;
      case 'maree':
        corps = ile(140, 62) + '<ellipse cx="160" cy="100" rx="140" ry="62" fill="none" stroke="#ff3d2e" stroke-width="22" opacity=".6"><animate attributeName="stroke-width" values="0;30;30;0" keyTimes="0;.3;.7;1" dur="3s" repeatCount="indefinite"/></ellipse>' +
          '<g>' + dragon(0, 0, C1) + '<animateMotion path="M40 100 L40 100 L96 100 L96 100" keyTimes="0;.15;.35;1" dur="3s" repeatCount="indefinite"/></g>' + dragon(220, 96, C2);
        break;
      case 'dalles':
        corps = ile(140, 62) + '<circle cx="160" cy="100" r="26" fill="#8a6a50" stroke="#ffb05a" stroke-width="2"><animate attributeName="fill" values="#8a6a50;#8a6a50;#ff3d2e;#c43b10;#c43b10" keyTimes="0;.45;.55;.65;1" dur="3s" repeatCount="indefinite"/></circle><path d="M160 100 L148 84 M160 100 L178 92 M160 100 L156 122 M160 100 L140 108" stroke="#fff" stroke-width="2" opacity=".7"/>' +
          '<g>' + dragon(0, 0, C1) + '<animateMotion path="M90 100 L160 100 L236 100 L236 100" keyTimes="0;.3;.55;1" dur="3s" repeatCount="indefinite"/></g>';
        break;
      case 'gruyere':
        corps = ile(140, 62) + [[100, 84, 16], [200, 118, 18], [150, 130, 12], [240, 80, 14], [70, 116, 12], [175, 78, 12]].map((c) => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="#c43b10" stroke="#ff7a1a" stroke-width="2"/>').join('') +
          dragon(130, 104, C1) + dragon(228, 100, C2);
        break;
      default:
        corps = ile(140, 62, [36, 14]) + [[96, 80, 12], [220, 124, 14]].map((c) => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="#c43b10" stroke="#ff7a1a" stroke-width="2"/>').join('') +
          dragon(70, 104, C1) + dragon(250, 96, C2) + dragon(190, 70, C3) + dragon(130, 136, C4) +
          lancer(160, 96, 80, 112, COULEUR_VOLCAN, 0, 20) + lancer(250, 96, 140, 132, C2, 1, 26) + lancer(190, 70, 74, 100, C3, 2);
    }
    return '<svg viewBox="0 0 320 180" role="img" aria-hidden="true">' + defs + fond + corps + '</svg>';
  }
