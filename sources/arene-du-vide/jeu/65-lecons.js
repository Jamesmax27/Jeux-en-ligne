  // =============================================================================================
  // Leçons animées (consignes du site : démonstration du geste, 3 étapes au plus, fermée d'un
  // toucher). À la première partie d'un défi qui apporte une mécanique, la partie attend et l'écran
  // « lecon » montre de petites scènes dessinées en SVG et animées en CSS (gabarit.html, « lc- »).
  // Une leçon vue est notée dans la sauvegarde (P.vus) : elle ne revient plus.
  // =============================================================================================
  const LECONS = {
    1: ['bouger', 'tirer', 'sauter'],
    2: ['boule'],
    3: ['gravite'],
    4: ['portail', 'tremplin'],
    5: ['equipe'],
    6: ['zone'],
    7: ['drapeau'],
  };
  // espace de noms SVG lu sur un dessin de la page (aucune adresse écrite dans le jeu)
  const NS_SVG = $('recharge').namespaceURI;
  function sv(tag, at, enfants) {
    const e = document.createElementNS(NS_SVG, tag);
    for (const k in at) e.setAttribute(k, at[k]);
    if (enfants) for (const c of enfants) if (c) e.appendChild(c);
    return e;
  }
  function svTexte(x, y, t, taille, coul) {
    const e = sv('text', { x, y, 'text-anchor': 'middle', 'font-size': taille || 8, fill: coul || '#e9f2ff', 'font-weight': 800 });
    e.textContent = t;
    return e;
  }
  // élément placé en (x, y) dont l'intérieur porte l'animation (la transformation CSS remplacerait
  // l'attribut « transform » de position)
  function place(x, y, classe, enfants) { return sv('g', { transform: `translate(${x} ${y})` }, [sv('g', { class: classe || '' }, enfants)]); }
  // pilote vu de côté, pieds en (0, 0)
  function silhouette(coul) {
    return [sv('g', { transform: 'scale(1.4)' }, [
      sv('rect', { x: -5, y: -6, width: 4, height: 6, rx: 1.5, fill: '#5d6b82' }),
      sv('rect', { x: 1, y: -6, width: 4, height: 6, rx: 1.5, fill: '#5d6b82' }),
      sv('rect', { x: -6, y: -17, width: 12, height: 12, rx: 3.5, fill: coul }),
      sv('rect', { x: -8, y: -16, width: 4, height: 9, rx: 1.5, fill: '#3a4660' }),
      sv('circle', { cx: 0, cy: -22, r: 5, fill: '#e4ecf7' }),
      sv('rect', { x: 0.5, y: -24.5, width: 5, height: 3.5, rx: 1.5, fill: coul }),
    ])];
  }
  const sol = (y) => sv('rect', { x: 0, y, width: 160, height: 100 - y, fill: '#132036' });
  const ligneSol = (y) => sv('line', { x1: 0, y1: y, x2: 160, y2: y, stroke: '#26364f', 'stroke-width': 1.5 });
  // souris : bouton gauche (g) ou droit (d) qui clignote
  function souris(x, y, bouton) {
    return place(x, y, '', [
      sv('rect', { x: -11, y: -16, width: 22, height: 32, rx: 10, fill: '#101a2c', stroke: '#9db0cb', 'stroke-width': 1.5 }),
      sv('path', { d: bouton === 'g' ? 'M-11 -6 V-6 A10 10 0 0 1 -1 -16 H0 V-4 H-11 Z' : 'M11 -6 A10 10 0 0 0 1 -16 H0 V-4 H11 Z', class: 'lc-clic', fill: bouton === 'g' ? '#46f0ff' : '#ff4fb0' }),
      sv('line', { x1: 0, y1: -16, x2: 0, y2: -4, stroke: '#9db0cb', 'stroke-width': 1.2 }),
      sv('line', { x1: -11, y1: -4, x2: 11, y2: -4, stroke: '#9db0cb', 'stroke-width': 1.2 }),
    ]);
  }
  // bouton rond de l'écran tactile, enfoncé en rythme
  function boutonRond(x, y, texte, coul, classe) {
    return place(x, y, classe || 'lc-bouton', [
      sv('circle', { r: 15, fill: 'rgba(16,26,44,0.9)', stroke: coul, 'stroke-width': 2 }),
      svTexte(0, 2.5, texte.toUpperCase(), texte.length > 5 ? 5.5 : 6.5),
    ]);
  }
  function touche(x, y, texte, delai, large) {
    const l = large || 16;
    const r = sv('rect', { x: -l / 2, y: -8, width: l, height: 16, rx: 3, class: 'lc-touche', stroke: '#9db0cb', 'stroke-width': 1.2 });
    r.style.animationDelay = delai + 's';
    return sv('g', { transform: `translate(${x} ${y})` }, [r, svTexte(0, 3, texte, 8)]);
  }
  const doigt = (x, y, classe) => place(x, y, classe, [sv('circle', { r: 7, fill: 'rgba(255,255,255,0.35)', stroke: '#fff', 'stroke-width': 1.5 })]);
  const CYAN = '#46f0ff', ROSE = '#ff4fb0', OR = '#ffcf4a';

  function figure(id) {
    const enfants = [];
    const b = (k) => T('hud.' + k);
    if (id === 'bouger') {
      if (TACTILE) {
        enfants.push(sv('rect', { x: 0, y: 0, width: 80, height: 100, fill: 'rgba(70,240,255,0.06)' }));
        enfants.push(sv('circle', { cx: 40, cy: 55, r: 24, fill: 'none', stroke: '#9db0cb', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
        enfants.push(place(40, 55, 'lc-pouce', [sv('circle', { r: 10, fill: 'rgba(70,240,255,0.35)', stroke: CYAN, 'stroke-width': 2 })]));
        enfants.push(sol(84), ligneSol(84));
        enfants.push(place(105, 84, 'lc-marche', silhouette(CYAN)));
      } else {
        const t = T('lecon.touches').split(' ');
        enfants.push(touche(80, 30, t[0] || 'Z', 0), touche(60, 50, t[1] || 'Q', 0.6), touche(80, 50, t[2] || 'S', 1.2), touche(100, 50, t[3] || 'D', 1.8));
        enfants.push(sol(84), ligneSol(84));
        enfants.push(place(30, 84, 'lc-marche', silhouette(CYAN)));
      }
    } else if (id === 'tirer') {
      enfants.push(sol(84), ligneSol(84));
      enfants.push(place(90, 84, 'lc-cible', silhouette(ROSE)));
      enfants.push(place(0, 0, 'lc-rayon', [sv('line', { x1: 0, y1: 100, x2: 90, y2: 58, stroke: CYAN, 'stroke-width': 2.5, 'stroke-linecap': 'round' })]));
      enfants.push(place(90, 58, 'lc-viseur', [
        sv('circle', { r: 7, fill: 'none', stroke: '#fff', 'stroke-width': 1.3 }),
        sv('line', { x1: -11, y1: 0, x2: -4, y2: 0, stroke: '#fff', 'stroke-width': 1.3 }), sv('line', { x1: 4, y1: 0, x2: 11, y2: 0, stroke: '#fff', 'stroke-width': 1.3 }),
        sv('line', { x1: 0, y1: -11, x2: 0, y2: -4, stroke: '#fff', 'stroke-width': 1.3 }), sv('line', { x1: 0, y1: 4, x2: 0, y2: 11, stroke: '#fff', 'stroke-width': 1.3 }),
      ]));
      if (TACTILE) { enfants.push(doigt(132, 30, 'lc-glisse')); enfants.push(boutonRond(138, 74, b('tir'), CYAN, 'lc-bouton')); }
      else enfants.push(souris(140, 50, 'g'));
    } else if (id === 'sauter') {
      enfants.push(sol(84), ligneSol(84));
      enfants.push(place(55, 84, 'lc-saut2', silhouette(CYAN)));
      enfants.push(sv('path', { d: 'M40 84 Q48 56 55 60 Q60 30 72 84', fill: 'none', stroke: 'rgba(70,240,255,0.35)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
      if (TACTILE) enfants.push(boutonRond(132, 50, b('saut'), '#e9f2ff', 'lc-deux'));
      else enfants.push(place(126, 50, 'lc-deux', [sv('rect', { x: -24, y: -8, width: 48, height: 16, rx: 3, fill: '#101a2c', stroke: '#9db0cb', 'stroke-width': 1.2 }), svTexte(0, 3, T('lecon.espace'), 7)]));
    } else if (id === 'boule') {
      enfants.push(sol(84), ligneSol(84));
      enfants.push(sv('rect', { x: 112, y: 8, width: 10, height: 76, fill: '#2a3a55' }));
      enfants.push(place(78, 84, '', silhouette(CYAN)));
      enfants.push(place(20, 84, 'lc-touche-boule', silhouette(ROSE)));
      enfants.push(sv('path', { d: 'M82 66 L110 40 L30 74', fill: 'none', stroke: 'rgba(255,79,176,0.4)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
      enfants.push(place(0, 0, 'lc-boule', [sv('circle', { r: 5, fill: ROSE }), sv('circle', { r: 9, fill: 'rgba(255,79,176,0.25)' })]));
      enfants.push(place(26, 70, 'lc-boum', [sv('circle', { r: 10, fill: 'rgba(255,190,230,0.85)' })]));
      if (TACTILE) enfants.push(boutonRond(142, 22, b('tir2'), ROSE));
      else enfants.push(souris(142, 26, 'd'));
    } else if (id === 'gravite') {
      enfants.push(sol(84), ligneSol(84));
      for (const [x, y] of [[20, 20], [60, 12], [110, 26], [140, 14], [86, 36]]) enfants.push(sv('circle', { cx: x, cy: y, r: 1.3, fill: '#c9d8ff', class: 'lc-etoile' }));
      enfants.push(sv('path', { d: 'M30 84 Q75 -6 120 84', fill: 'none', stroke: 'rgba(70,240,255,0.35)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
      enfants.push(place(30, 84, 'lc-flotte', silhouette(CYAN)));
    } else if (id === 'portail') {
      enfants.push(sol(84), ligneSol(84));
      enfants.push(sv('ellipse', { cx: 62, cy: 66, rx: 9, ry: 19, fill: 'rgba(170,110,255,0.25)', stroke: '#b98cff', 'stroke-width': 3, class: 'lc-anneau' }));
      enfants.push(sv('ellipse', { cx: 112, cy: 66, rx: 9, ry: 19, fill: 'rgba(170,110,255,0.25)', stroke: '#b98cff', 'stroke-width': 3, class: 'lc-anneau' }));
      enfants.push(place(20, 84, 'lc-portail', silhouette(CYAN)));
    } else if (id === 'tremplin') {
      enfants.push(sol(84), ligneSol(84));
      enfants.push(sv('rect', { x: 92, y: 36, width: 62, height: 6, fill: '#2a3a55' }));
      enfants.push(sv('rect', { x: 48, y: 80, width: 24, height: 4, rx: 2, fill: '#4ee38a', class: 'lc-pad' }));
      enfants.push(sv('path', { d: 'M60 80 Q80 14 116 36', fill: 'none', stroke: 'rgba(78,227,138,0.4)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
      enfants.push(place(16, 84, 'lc-tremplin', silhouette(CYAN)));
    } else if (id === 'equipe') {
      enfants.push(sol(84), ligneSol(84));
      enfants.push(place(24, 84, '', silhouette(CYAN)), place(52, 84, '', silhouette(CYAN)));
      enfants.push(place(122, 84, 'lc-cible', silhouette(ROSE)), place(146, 84, '', silhouette(ROSE)));
      enfants.push(place(0, 0, 'lc-rayon', [sv('line', { x1: 30, y1: 70, x2: 122, y2: 66, stroke: CYAN, 'stroke-width': 2.5, 'stroke-linecap': 'round' })]));
      enfants.push(sv('circle', { cx: 52, cy: 56, r: 22, fill: 'none', stroke: 'rgba(70,240,255,0.35)', 'stroke-width': 1.5, 'stroke-dasharray': '2 3' }));
    } else if (id === 'zone') {
      enfants.push(sol(70), ligneSol(70));
      enfants.push(sv('ellipse', { cx: 80, cy: 78, rx: 46, ry: 12, fill: 'rgba(70,240,255,0.12)', stroke: CYAN, 'stroke-width': 2, class: 'lc-anneau' }));
      enfants.push(place(80, 80, '', silhouette(CYAN)));
      enfants.push(sv('rect', { x: 30, y: 14, width: 100, height: 9, rx: 4.5, fill: '#101a2c', stroke: '#26364f' }));
      enfants.push(place(31, 15, '', [sv('rect', { x: 0, y: 0, width: 98, height: 7, rx: 3.5, fill: CYAN, class: 'lc-barre' })]));
    } else if (id === 'drapeau') {
      enfants.push(sol(84), ligneSol(84));
      enfants.push(sv('rect', { x: 8, y: 80, width: 30, height: 4, rx: 2, fill: CYAN, class: 'lc-pad' }));
      enfants.push(sv('rect', { x: 122, y: 80, width: 30, height: 4, rx: 2, fill: ROSE }));
      enfants.push(place(137, 84, 'lc-drapeau', [sv('line', { x1: 0, y1: 0, x2: 0, y2: -30, stroke: '#e9f2ff', 'stroke-width': 1.8 }), sv('path', { d: 'M0 -30 L16 -24 L0 -18 Z', fill: ROSE })]));
      enfants.push(place(23, 84, 'lc-porteur', silhouette(CYAN)));
    }
    return sv('svg', { viewBox: '0 0 160 100', 'aria-hidden': 'true' }, enfants);
  }

  function montrerLecon(n) {
    const etapes = LECONS[n];
    if (!etapes || (P.vus >> n) & 1 || window.JEL_APERCU || window.JEL_AFFICHE) return false;
    IU.pause = true;
    if (partie && partie.mode === 'local') partie.pause(true);
    relacherTout();
    $('leconTitre').textContent = T(n === 1 ? 'lecon.titreDebut' : 'lecon.titre');
    const z = $('leconEtapes');
    vider(z);
    for (const id of etapes) {
      const d = creer('div', 'etape');
      d.appendChild(figure(id));
      d.appendChild(creer('b', '', T('lecon.e.' + id)));
      const g = T('lecon.g.' + id + (TACTILE ? '.d' : '.c'), { b: T(id === 'boule' ? 'hud.tir2' : id === 'sauter' ? 'hud.saut' : 'hud.tir') });
      if (g.indexOf('lecon.') !== 0) d.appendChild(creer('span', 'geste', g));
      z.appendChild(d);
    }
    $('leconNote').textContent = T(TACTILE ? 'lecon.toucher' : 'lecon.cliquer');
    IU.lecon = n;
    aller('lecon');
    return true;
  }
  function fermerLecon() {
    if (!IU.lecon) return;
    P.vus |= 1 << IU.lecon;
    IU.lecon = 0;
    sauver();
    IU.pause = false;
    if (partie && partie.mode === 'local') partie.pause(false);
    aller('');
    verrouillerPointeur();
  }
  $('lecon').addEventListener('click', () => { demarrerSon(); jouerSon('clic'); fermerLecon(); });
