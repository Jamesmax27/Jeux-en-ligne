/*
 * 50-partie : l'écran de jeu. Boucle d'affichage, commandes (manette au doigt, clavier, toucher le sol),
 * boutons d'action, panneaux (tâche, plan, mauvais tours, registre), réunion, annonces et sons.
 *
 * Tout ce qui s'affiche vient de QJS.vue(etat, moi) (15-vue) : jamais de l'état lui-même. L'écran est
 * rebâti d'après la vue à chaque tick (on peut arriver en pleine réunion après une reconnexion) ; les
 * événements ne servent qu'aux effets, aux sons et aux messages.
 */
(function () {
  'use strict';
  var QJS = window.QJS, D = QJS.D, O = QJS.O, T = QJS.T, $ = QJS.$, montrer = QJS.montrer, creer = QJS.creer, vider = QJS.vider, P = QJS.P;
  var PH = D.PH, RE = D.RE, V = D.V, ROLE = D.ROLE, EV = D.EV, R = D.R, G = D.G, S = D.S, F = D.F, U = D.U, OR = D.O;
  var cv = $('monde'), g = cv.getContext('2d');
  var W = 0, H = 0, DPR = 1, temps = 0;
  var M = null;                       // la partie affichée
  var touches = {};                   // clavier
  var doigt = null;                   // pointeur qui tient la manette ou vise le sol

  function partie() { return QJS.partie; }
  function ordre(o) { try { if (partie() && partie().etat) partie().ordre(o); } catch (e) { /* partie finie */ } }

  // Texte à trous ({a}, {b}…) rempli par du texte ou des éléments (pastilles de couleur).
  function composer(texte, vars) {
    var frag = document.createDocumentFragment(), re = /\{(\w+)\}/g, i = 0, m;
    while ((m = re.exec(texte))) {
      if (m.index > i) frag.appendChild(document.createTextNode(texte.slice(i, m.index)));
      var v = vars ? vars[m[1]] : undefined;
      frag.appendChild(v && v.nodeType ? v : document.createTextNode(v === undefined ? m[0] : String(v)));
      i = re.lastIndex;
    }
    if (i < texte.length) frag.appendChild(document.createTextNode(texte.slice(i)));
    return frag;
  }
  QJS.composer = composer;
  function gras(t) { return creer('b', '', t); }
  function coDe(c) { var l = M.vue.liste; for (var i = 0; i < l.length; i++) if (l[i].c === c) return l[i].co; return 0; }
  function qui(c) { return QJS.etiquette(coDe(c)); }
  function nomTache(genre) { return T('tache.' + genre + '.nom'); }

  // ------------------------------------------------------------------------------------------------
  // Messages
  // ------------------------------------------------------------------------------------------------
  function toast(contenu, classe, duree) {
    var z = $('toasts'), el = creer('div', 'toast' + (classe ? ' ' + classe : ''));
    if (typeof contenu === 'string') el.textContent = contenu; else el.appendChild(contenu);
    z.appendChild(el);
    while (z.children.length > 3) z.removeChild(z.firstChild);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, duree || 3200);
  }
  QJS.toast = toast;
  var annonceFin = 0;
  function annoncer(titre, lignes, classe, duree, extra) {
    var a = $('annonce');
    vider(a);
    a.className = classe || '';
    a.appendChild(creer('h2', '', titre));
    (lignes || []).forEach(function (l) { var p = creer('p'); if (typeof l === 'string') p.textContent = l; else p.appendChild(l); a.appendChild(p); });
    if (extra) a.appendChild(extra);
    montrer(a, true);
    annonceFin = performance.now() + (duree || 4200);
  }
  function annonceRole(long) {
    var v = M && M.vue;
    if (!v || !v.je) return;
    var je = v.je, far = je.r === ROLE.FARFADET, lignes = [], extra = null, titre;
    if (v.mode === 1) {
      if (far) { titre = T('role.chasseur.titre'); lignes.push(T('role.chasseur.texte')); }
      else {
        titre = T('role.cache.titre');
        var ch = v.liste.filter(function (x) { return x.role === ROLE.FARFADET; })[0];
        if (ch) lignes.push(composer(T('role.cache.qui'), { a: QJS.etiquette(ch.co) }));
        lignes.push(T('role.cache.texte'));
      }
    } else if (far) {
      titre = T('role.farfadet.titre'); lignes.push(T('role.farfadet.texte'));
      var amis = v.liste.filter(function (x) { return x.role === ROLE.FARFADET && !x.moi; });
      if (amis.length) {
        extra = creer('div', 'amis');
        extra.appendChild(creer('b', '', T('role.complice')));
        amis.forEach(function (x) { extra.appendChild(QJS.etiquette(x.co)); });
        lignes.push(T('role.partage'));
      }
      if (je.sp === ROLE.METAMORPHE) lignes.push(T('role.metamorphe'));
    } else {
      titre = T('role.apprenti.titre'); lignes.push(T('role.apprenti.texte'));
      if (je.sp === ROLE.DEVIN) lignes.push(T('role.devin'));
      if (je.sp === ROLE.GARDIEN) lignes.push(T('role.gardien'));
    }
    if (v.esprit) lignes.push(T(far ? 'role.espritF' : 'role.espritA'));
    var premiere = M.info.genre === 'mission' && M.info.mission === 1;
    if (premiere || long) lignes.push(T(('ontouchstart' in window) || navigator.maxTouchPoints > 0 ? 'aide.doigt' : 'aide.clavier'));
    annoncer(titre, lignes, far ? 'farfadet' : '', long ? 7000 : premiere ? 6500 : 4600, extra);
  }

  // ------------------------------------------------------------------------------------------------
  // Entrée et sortie de l'écran de jeu
  // ------------------------------------------------------------------------------------------------
  // info : { genre: 'mission' | 'libre' | 'ligne', mission, enLigne, reglages (hôte d'un salon privé) }
  function entrer(info) {
    fermerPanneau(true);
    M = {
      info: info || {}, vue: null, tVue: -1, C: null, pos: {}, posPrec: {}, face: {}, pred: null, predPrec: null, effets: [], vus: {},
      dirVoulue: 0, dsVoulu: -1, dirEnvoyee: 0, tEnvoi: 0, cible: null, cam: { ox: 0, oy: 0, s: 48 }, cles: {}, usage: null,
      tache: null, pan: null, reu: null, fini: false, styleEnvoye: false, vie: 0, coasT: 0, listeOuverte: W >= 900, aVuRole: false, restePrevenu: false,
    };
    QJS.jeu.M = M;
    vider($('toasts')); montrer('annonce', false); montrer('reunion', false); montrer('bandeBas', false); montrer('alerte', false); montrer('manette', false);
    montrer('reseau', false); $('reseau').classList.add('cache');
    QJS.aller('jeu');
    QJS.musique(null);
  }
  function quitter() {
    fermerPanneau(true);
    M = null; QJS.jeu.M = null; doigt = null; touches = {};
    montrer('reunion', false); montrer('annonce', false); montrer('prep', false);
  }

  // ------------------------------------------------------------------------------------------------
  // Chaque tick : nouvelle vue, événements, interface
  // ------------------------------------------------------------------------------------------------
  function surTick() {
    var pa = partie(), E = pa.etat, v = QJS.vue(E, pa.camp), prec = M.vue;
    M.vue = v; M.tVue = E.t;
    if (v.ph === PH.PREP) { preparation(v); return; }
    montrer('prep', false);
    M.C = O.carte(v.ca);
    var k, p, je = v.je;

    // Positions (pour glisser d'un tick à l'autre) et sens du regard.
    M.posPrec = M.pos; M.pos = {};
    for (k = 0; k < v.persos.length; k++) {
      p = v.persos[k];
      M.pos[p.cle] = { x: p.x, y: p.y };
      var a = M.posPrec[p.cle];
      if (a && a.x !== p.x) M.face[p.cle] = p.x > a.x ? 1 : -1;
    }
    // Mon personnage : dessiné là où il sera quand mes derniers gestes auront été joués (pas de retard sous le doigt).
    M.predPrec = M.pred;
    M.pred = predire(v);
    if (!M.predPrec || Math.abs(M.predPrec.x - M.pred.x) + Math.abs(M.predPrec.y - M.pred.y) > 3 * U) M.predPrec = M.pred;
    if (M.pred.x !== M.predPrec.x) M.face[v.moi] = M.pred.x > M.predPrec.x ? 1 : -1;
    if (M.cible && (v.ph !== PH.JEU || (Math.abs(je.x - M.cible.x) < 160 && Math.abs(je.y - M.cible.y) < 160) || (je.d === 0 && je.ds < 0 && M.dsVoulu < 0))) M.cible = null;
    if (je.ds < 0 && M.dsVoulu >= 0 && E.t - M.tVers > 4) M.dsVoulu = -1;

    // Événements pas encore vus.
    for (k = 0; k < v.ev.length; k++) {
      var cle = v.ev[k].slice(0, 5).join(',');
      if (M.vus[cle]) continue;
      M.vus[cle] = v.t;
      try { surEvenementJeu(v.ev[k], v); } catch (e) { /* un effet raté n'arrête rien */ }
    }
    if (v.t % 50 === 0) Object.keys(M.vus).forEach(function (c) { if (M.vus[c] < v.t - 40) delete M.vus[c]; });

    // Je viens d'être changé en grenouille ou renvoyé.
    if (prec && prec.je && prec.je.v === V.VIVANT && je.v !== V.VIVANT) {
      fermerPanneau(true);
      if (je.v === V.GRENOUILLE) { annoncer(T(v.mode === 1 ? 'msg.attrape.titre' : 'msg.grenouille.titre'), [T(je.r === ROLE.FARFADET ? 'role.espritF' : 'role.espritA')], '', 5200); QJS.vibrer(300); }
    }
    if (!M.aVuRole && v.ph === PH.JEU) { M.aVuRole = true; annonceRole(false); QJS.jouerSon(je.r === ROLE.FARFADET ? 'farfadet' : 'apprenti'); QJS.musique(v.mode === 1 ? 'chasse' : 'jeu'); }

    if (v.ph === PH.REUNION && v.reu) majReunion(v); else if (M.reu) { M.reu = null; montrer('reunion', false); }
    if (v.ph === PH.FIN && !M.fini) {
      M.fini = true; fermerPanneau(true);
      var m0 = M;
      setTimeout(function () { if (M === m0 && QJS.menus) QJS.menus.bilan(m0.vue, m0.info); }, 1800);
    }
    suivreTache(v, E.t);
    majHud(v);
    if (M.pan && M.pan.maj) M.pan.maj(v);
    // Une grenouille coasse tout près, derrière un mur.
    if (v.coas.length && v.ph === PH.JEU && v.t - M.coasT > 32) { M.coasT = v.t; QJS.jouerSon('coasse', { volume: 0.5 }); }
    if (!M.restePrevenu && v.ph === PH.JEU && v.reste < 600) { M.restePrevenu = true; toast(T('msg.bientotFini'), 'or', 5000); }
  }

  function preparation(v) {
    montrer('prep', true); montrer('reunion', false);
    var pa = partie(), n = 0, ctl = pa.etat.ctl || [];
    for (var c = 0; c < ctl.length; c++) if (ctl[c] === 0) n++;
    $('prepTexte').textContent = M.info.enLigne ? T('prep.ligne', { n: n }) : T('prep.seul');
    if (v.R) M.reglagesVus = v.R;      // réglages tels que choisis (« au hasard » compris), pour la partie suivante du salon
    if (!M.styleEnvoye && v.t >= 1) {
      M.styleEnvoye = true;
      ordre([OR.STYLE, P.co, P.ch, P.fa]);
      if (M.info.enLigne && M.info.reglages) ordre([OR.REGLER, M.info.rang || 1].concat(M.info.reglages));
    }
    majHud(v);
  }

  // Où sera mon personnage dans deux ticks si rien ne change (mêmes règles que la simulation).
  function predire(v) {
    var je = v.je, f = { x: je.x, y: je.y, d: M.dirVoulue, ds: M.dsVoulu, v: je.v };
    if (v.ph !== PH.JEU || je.mi >= 0 || je.tc >= 0 || je.te >= 0 || M.tache) return f;
    if (v.mode === 1 && je.r === ROLE.FARFADET && v.sablier && v.sablier.gel > 0) return f;
    if (!f.d && f.ds < 0) return f;
    var faux = { pf: v.pf };
    try { for (var i = 0; i < 2; i++) O.bouger(faux, M.C, f, je.vitesse); } catch (e) { f.x = je.x; f.y = je.y; }
    return f;
  }

  // ------------------------------------------------------------------------------------------------
  // Événements : effets, sons, messages
  // ------------------------------------------------------------------------------------------------
  function effet(nom, x, y, duree) { M.effets.push({ nom: nom, x: x, y: y, t0: performance.now(), duree: duree || 900 }); if (M.effets.length > 24) M.effets.shift(); }
  function posDe(c, v) {
    var k;
    for (k = 0; k < v.corps.length; k++) if (v.corps[k].c === c) return v.corps[k];
    for (k = 0; k < v.persos.length; k++) if (v.persos[k].cle === c) return v.persos[k];
    return null;
  }
  function surEvenementJeu(e, v) {
    var t = e[1], a = e[2], b = e[3], c = e[4], moi = v.moi, p, C = M.C;
    switch (t) {
      case EV.SORT:
        p = posDe(b, v);
        if (p) effet('sort', p.x, p.y, 1100);
        QJS.jouerSon('sort'); setTimeout(function () { QJS.jouerSon('coasse'); }, 450);
        if (v.mode === 1 && b !== moi) toast(composer(T('msg.attrape'), { a: qui(b) }), 'rouge');
        if (a === moi) { P.stats.sorts++; QJS.vibrer(60); }
        break;
      case EV.BOUCLIER:
        p = posDe(b, v);
        if (p) effet('bouclier', p.x, p.y, 1100);
        QJS.jouerSon('bouclier');
        if (b === moi) toast(T('msg.bouclier.moi'), 'or', 4200);
        else if (a === moi) toast(T('msg.bouclier.rate'), 'rouge', 4200);
        else if (c === moi) toast(composer(T('msg.bouclier.gardien'), { a: qui(b) }), 'or', 4200);
        break;
      case EV.VISIBLE:
        if (C.postes[b]) effet(C.postes[b].g === 13 ? 'etoile' : 'arrosage', C.postes[b].px, C.postes[b].py, 1600);
        QJS.jouerSon('tinte');
        break;
      case EV.ETAPE:
        QJS.jouerSon(c ? 'tache' : 'etape');
        P.stats.taches++;
        toast(T(c ? 'msg.tacheFinie' : 'msg.etapeFinie'), 'vert', 2200);
        break;
      case EV.REUNION:
        fermerPanneau(true);
        QJS.jouerSon(b >= 0 ? 'signaler' : 'cloche'); setTimeout(function () { QJS.jouerSon('reunion'); }, 500);
        QJS.musique('reunion'); QJS.vibrer(200);
        break;
      case EV.DIT: QJS.jouerSon('phrase', { grave: a % 4 }); break;
      case EV.VOTE: QJS.jouerSon('vote'); break;
      case EV.VERDICT: QJS.jouerSon(a >= 0 ? 'renvoi' : 'rien'); break;
      case EV.SABOTAGE:
        QJS.jouerSon(a === S.CHAUDRON ? 'alarme' : 'sabotage'); QJS.vibrer(120);
        if (a === S.CHAUDRON || a === S.CHANDELLES) QJS.musique('alerte');
        break;
      case EV.PORTES:
        QJS.jouerSon('porte');
        toast(composer(T('msg.portes'), { a: gras(QJS.nomSalle(C, a)) }), 'rouge');
        break;
      case EV.REPARE:
        QJS.jouerSon('repare');
        toast(T('msg.repare.' + a), 'vert');
        if (v.ph === PH.JEU) QJS.musique(v.mode === 1 ? 'chasse' : 'jeu');
        break;
      case EV.MIROIR:
        effet('miroir', e[5], e[6], 900); QJS.jouerSon('miroir');
        break;
      case EV.JEU: QJS.musique(v.mode === 1 ? 'chasse' : 'jeu'); break;
      case EV.DEVIN:
        QJS.jouerSon('pouvoir');
        toast(composer(T('msg.devin'), { a: gras(QJS.nomSalle(C, b)) }), 'or', 6000);
        break;
      case EV.METAMORPHE: QJS.jouerSon('pouvoir'); toast(composer(T('msg.metamorphe'), { a: qui(b) }), 'vert', 4200); break;
      case EV.GARDE: QJS.jouerSon('bouclier'); toast(composer(T('msg.garde'), { a: qui(b) }), 'or', 4200); break;
      case EV.RUEE: QJS.jouerSon('ruee'); toast(T('msg.ruee'), 'rouge', 4500); break;
      case EV.FIN: QJS.musique(null); break;
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Barre du haut, boutons d'action, bandeau du bas, liste des tâches
  // ------------------------------------------------------------------------------------------------
  function cle(nom, valeur) { if (M.cles[nom] === valeur) return false; M.cles[nom] = valeur; return true; }
  function delai(bouton, dixiemes) {
    var d = bouton.querySelector('.delai');
    if (dixiemes > 0) { if (!d) { d = creer('span', 'delai'); bouton.appendChild(d); } d.textContent = Math.ceil(dixiemes / 10); } else if (d) bouton.removeChild(d);
  }
  function majHud(v) {
    var prep = v.ph === PH.PREP, jeu = v.ph === PH.JEU, je = v.je || null;
    montrer('actions', jeu); montrer('outils', jeu); montrer('haut', !prep);
    if (prep || !je) { montrer('liste', false); montrer('alerte', false); montrer('bandeBas', false); return; }
    var far = je.r === ROLE.FARFADET, vivant = je.v === V.VIVANT, A = v.actions, C = M.C;

    // Rôle
    var nomRole = v.esprit ? 'role.esprit' : v.mode === 1 ? (far ? 'role.chasseur' : 'role.cache') : far ? (je.sp === ROLE.METAMORPHE ? 'role.nom.metamorphe' : 'role.farfadet')
      : je.sp === ROLE.DEVIN ? 'role.nom.devin' : je.sp === ROLE.GARDIEN ? 'role.nom.gardien' : 'role.apprenti';
    if (cle('role', nomRole + je.co)) {
      var r = $('role'); vider(r);
      r.className = far ? 'farfadet' : '';
      r.appendChild(QJS.pastille(je.co, 34)); r.appendChild(creer('span', '', T(nomRole)));
    }
    // Jauge : tâches de tous, ou sablier du cache-cache
    var j = $('jauge'), ji = j.firstChild, js = j.lastChild;
    if (v.sablier) {
      j.className = 'sablier' + (v.sablier.ru ? ' ruee' : '');
      ji.style.width = Math.max(0, Math.min(100, (v.sablier.sb * 100) / Math.max(1, v.sablier.sm))) + '%';
      js.textContent = T('hud.sablier', { s: Math.max(0, Math.ceil(v.sablier.sb / 10)), n: v.sablier.restants });
    } else {
      j.className = '';
      ji.style.width = (v.barre < 0 ? 0 : v.barre) + '%';
      js.textContent = v.barre < 0 ? T('hud.barreCachee') : T('hud.barre', { n: v.barre });
    }
    // Alerte : mauvais tour en cours
    var al = '', calme = false;
    if (jeu && v.sab.g === S.CHAUDRON) al = T('alerte.chaudron', { s: Math.ceil(v.sab.t / 10) });
    else if (jeu && v.sab.g === S.CHANDELLES) al = T('alerte.chandelles');
    else if (jeu && v.sab.g === S.HIBOUX) al = T('alerte.hiboux');
    else if (jeu && v.sablier && v.sablier.gel > 0) { al = T(far ? 'alerte.gelMoi' : 'alerte.gel', { s: Math.ceil(v.sablier.gel / 10) }); calme = true; }
    var ael = $('alerte');
    montrer(ael, !!al);
    if (al) { ael.textContent = al; ael.className = calme || far ? 'calme' : ''; }

    if (!jeu) { montrer('liste', false); montrer('bandeBas', false); return; }

    // Bouton « Utiliser » : réparer, tâche, outil, cloche (dans cet ordre)
    var u = null, P0;
    if (A.reparer >= 0) u = { type: 'reparer', p: A.reparer, texte: 'act.reparer', icone: 'reparer' };
    else if (A.tache >= 0) u = { type: 'tache', p: A.tache, texte: far ? 'act.semblant' : 'act.utiliser', icone: 'utiliser' };
    else if (A.outil >= 0) { P0 = C.postes[A.outil]; u = { type: 'outil', p: A.outil, texte: 'act.regarder', icone: P0.g === G.PLAN ? 'carte' : 'oeil' }; }
    else if (A.cloche) u = { type: 'cloche', p: -1, texte: 'act.cloche', icone: 'cloche' };
    M.usage = je.mi >= 0 || je.tc >= 0 || je.te >= 0 ? null : u;
    var bu = $('aUtiliser');
    bu.disabled = !M.usage;
    bu.classList.toggle('prete', !!M.usage);
    if (cle('usage', u ? u.texte + u.icone : '-')) {
      $('aUtiliserTexte').textContent = T(u ? u.texte : 'act.utiliser');
      bu.setAttribute('data-icone', u ? u.icone : 'utiliser'); QJS.poserIcones(bu.parentNode);
    }
    montrer('aSignaler', A.signaler && je.mi < 0);
    var bs = $('aSort');
    montrer(bs, far && vivant && je.mi < 0);
    if (far && vivant) {
      bs.disabled = A.sort < 0; bs.classList.toggle('prete', A.sort >= 0); delai(bs, je.rc);
      if (cle('sortTexte', v.mode)) $('aSortTexte').textContent = T(v.mode === 1 ? 'act.attraper' : 'act.sort');
    }
    var bsa = $('aSaboter'), peutSab = v.sabotages.length > 0 || v.portes.length > 0;
    montrer(bsa, far && v.mode === 0 && v.R[R.SABOTAGES] > 0 && je.mi < 0);
    bsa.disabled = !peutSab; delai(bsa, v.sab.g ? 0 : v.sab.rc);
    var bm = $('aMiroir');
    montrer(bm, far && vivant && v.mode === 0 && v.R[R.MIROIRS] === 1 && je.mi < 0);
    bm.disabled = A.miroir < 0; bm.classList.toggle('prete', A.miroir >= 0);
    var bp = $('aPouvoir'), pouvoir = vivant && v.mode === 0 && (je.sp === ROLE.GARDIEN || je.sp === ROLE.METAMORPHE);
    montrer(bp, pouvoir && je.mi < 0);
    if (pouvoir) {
      bp.disabled = A.pouvoir < 0; delai(bp, je.pv);
      if (cle('pouvoir', je.sp)) $('aPouvoirTexte').textContent = T(je.sp === ROLE.GARDIEN ? 'act.bouclier' : 'act.deguiser');
    }

    majBande(v);
    majListe(v);
  }

  // Bandeau du bas : ce qui m'occupe (miroir, réparation, faire semblant, tableaux, déguisement).
  function majBande(v) {
    var je = v.je, C = M.C, b = $('bandeBas'), etat = '', k;
    if (je.mi >= 0) etat = 'miroir' + je.mi;
    else if (je.te >= 0) etat = 'repare' + je.te;
    else if (je.tc >= 0 && je.r === ROLE.FARFADET) etat = 'semblant' + je.tc;
    else if (je.ou === G.TABLEAUX) etat = 'tableaux';
    else if (je.deguise > 0) etat = 'deguise';
    montrer(b, !!etat && !M.pan);
    if (!etat) { M.cles.bande = ''; return; }
    if (cle('bande', etat)) {
      vider(b);
      if (je.mi >= 0) {
        b.appendChild(creer('div', '', T('bande.miroir')));
        var rg = creer('div', 'rang');
        var bo = creer('button', 'btn petit or', T('bande.sortir'));
        bo.addEventListener('click', function () { ordre([OR.MIROIR, 0, 0]); });
        rg.appendChild(bo);
        C.miroirs[je.mi].liens.forEach(function (m2) {
          var mm = C.miroirs[m2], bb = creer('button', 'btn petit', '→ ' + QJS.nomSalle(C, O.salleEn(C, mm.px, mm.py)));
          bb.addEventListener('click', function () { QJS.jouerSon('miroir'); ordre([OR.MIROIR, 2, m2]); });
          rg.appendChild(bb);
        });
        b.appendChild(rg);
      } else if (je.te >= 0) {
        b.appendChild(creer('div', 'txt', ''));
        var jp = creer('div', 'jaugeP'); jp.appendChild(creer('i')); b.appendChild(jp);
      } else if (etat.indexOf('semblant') === 0) {
        b.appendChild(creer('div', '', T('bande.semblant')));
        var jp2 = creer('div', 'jaugeP'); jp2.appendChild(creer('i')); b.appendChild(jp2);
        var ba = creer('button', 'btn petit', T('bande.arreter'));
        ba.addEventListener('click', function () { if (M && M.vue.je.tc >= 0) ordre([OR.TACHE, M.vue.je.tc, 0]); if (M) M.tache = null; });
        b.appendChild(ba);
      } else if (etat === 'tableaux') {
        b.appendChild(creer('div', '', T('bande.tableaux')));
      } else b.appendChild(creer('div', 'txt', ''));
    }
    if (je.te >= 0) {
      var chaud = v.sab.g === S.CHAUDRON;
      b.querySelector('.txt').textContent = T(chaud ? (v.sab.p > 0 ? 'bande.leviers' : 'bande.levierSeul') : 'bande.repare');
      b.querySelector('.jaugeP i').style.width = Math.min(100, (v.sab.p * 100) / (chaud ? 10 : 30)) + '%';
    } else if (etat.indexOf('semblant') === 0 && M.tache) {
      b.querySelector('.jaugeP i').style.width = Math.min(100, ((v.t - je.td) * 100) / Math.max(1, M.tache.duree)) + '%';
    } else if (etat === 'deguise') {
      k = b.querySelector('.txt'); vider(k);
      k.appendChild(composer(T('bande.deguise', { s: Math.ceil(je.deguise / 10) }), {}));
    }
  }

  function majListe(v) {
    var je = v.je, C = M.C, l = $('liste'), far = je.r === ROLE.FARFADET;
    var voir = M.listeOuverte && je.tl.length > 0 && !(far && v.esprit);
    montrer(l, voir);
    $('bListe').classList.toggle('actif', voir);
    if (!voir) return;
    if (!cle('liste', JSON.stringify(je.tl) + je.tc + far)) return;
    vider(l);
    l.appendChild(creer('h3', '', T(far ? 'liste.semblant' : v.mode === 1 ? 'liste.cache' : 'liste.titre')));
    var ul = creer('ul');
    je.tl.forEach(function (t) {
      var Tc = C.taches[t[0]], etape = Math.min(t[1], Tc.e.length - 1), Po = C.postes[Tc.e[etape]], li = creer('li', t[2] ? 'fait' : je.tc === Tc.e[etape] ? 'cours' : '');
      li.appendChild(document.createTextNode(nomTache(Po.g) + ' '));
      li.appendChild(creer('small', '', '· ' + QJS.nomSalle(C, Po.s) + (Tc.e.length > 1 ? ' (' + Math.min(t[1] + (t[2] ? 0 : 1), Tc.e.length) + '/' + Tc.e.length + ')' : '')));
      ul.appendChild(li);
    });
    l.appendChild(ul);
  }

  // ------------------------------------------------------------------------------------------------
  // Panneaux
  // ------------------------------------------------------------------------------------------------
  function ouvrirPanneau(titre, aide, large) {
    fermerPanneau(true);
    $('panTitre').textContent = titre;
    $('panAide').textContent = aide || ''; montrer('panAide', !!aide);
    var c = $('panCorps'); vider(c); c.className = '';
    $('panBoite').classList.toggle('large', !!large);
    montrer('panneau', true);
    M.pan = { type: '', fermer: null, maj: null };
    stopperMarche();
    return c;
  }
  // silencieux : la simulation a déjà fermé (réunion, sort…) ; sinon c'est le joueur qui ferme.
  function fermerPanneau(silencieux) {
    if (!M || !M.pan) { montrer('panneau', false); return; }
    var pan = M.pan;
    M.pan = null;
    try { if (pan.fermer) pan.fermer(!!silencieux); } catch (e) { /* rien */ }
    montrer('panneau', false);
    vider($('panCorps'));
  }

  // --- Une tâche : mini-jeu (apprenti) ou faire semblant (farfadet) ---
  function ouvrirTache(p) {
    var v = M.vue, C = M.C, genre = C.postes[p].g, far = v.je.r === ROLE.FARFADET;
    ordre([OR.TACHE, p, 1]);
    M.tache = { poste: p, genre: genre, t0: v.t, gagne: false, envoye: 0, duree: D.TYPES[genre].bot, far: far, pris: false };
    if (far) return;                                        // le farfadet garde les yeux sur la salle : simple jauge en bas
    var zone = ouvrirPanneau(nomTache(genre), '');
    zone.className = 'tache';
    M.pan.type = 'tache';
    var poignee = null, t = M.tache;
    var fini = function () { if (M && M.tache === t) { t.gagne = true; QJS.jouerSon('bon'); } };
    try {
      if (QJS.taches && QJS.taches.ouvrir) poignee = QJS.taches.ouvrir(zone, genre, { graine: (partie().etat.a ^ (p * 7919) ^ (v.t * 31)) >>> 0, T: T, son: QJS.jouerSon, fini: fini, etape: function () {} });
    } catch (e) { poignee = null; }
    if (!poignee) poignee = tacheDeSecours(zone, fini);
    M.pan.fermer = function (silencieux) {
      try { poignee.fermer(); } catch (e) { /* rien */ }
      if (!silencieux && M && M.tache === t && !t.gagne) ordre([OR.TACHE, p, 0]);
      if (M && M.tache === t && !t.gagne) M.tache = null;
    };
  }
  // Si le mini-jeu manque : trois gros boutons à toucher.
  function tacheDeSecours(zone, fini) {
    var n = 0, b = creer('button', 'btn gros or', '✦ ✦ ✦');
    b.style.margin = 'auto';
    b.addEventListener('click', function () { n++; QJS.jouerSon('clic'); b.textContent = n === 1 ? '★ ✦ ✦' : n === 2 ? '★ ★ ✦' : '★ ★ ★'; if (n === 3) fini(); });
    zone.style.display = 'flex'; zone.appendChild(b);
    return { fermer: function () { zone.style.display = ''; } };
  }
  // À chaque tick : la simulation a-t-elle bien pris la tâche, peut-on la finir, l'a-t-elle annulée ?
  function suivreTache(v, tick) {
    var t = M.tache;
    if (!t) return;
    var je = v.je;
    if (je.tc === t.poste) t.pris = true;
    if (v.ph !== PH.JEU || (t.pris && je.tc !== t.poste) || (!t.pris && tick - t.t0 > 8)) {
      M.tache = null;
      if (M.pan && M.pan.type === 'tache') fermerPanneau(true);
      return;
    }
    if (!t.pris) return;
    if (t.far && tick - je.td >= t.duree) t.gagne = true;
    if (t.gagne && tick - je.td >= D.TYPES[t.genre].min && tick - t.envoye > 5) { t.envoye = tick; ordre([OR.TACHE, t.poste, 2]); }
  }

  // --- Plan de l'académie ---
  // mode : 'plan' (où suis-je, mes tâches, qui est où si je suis devant le plan magique), 'portes' (salle à fermer), 'tableaux'
  function ouvrirPlan(mode) {
    var titre = mode === 'portes' ? T('plan.portes') : mode === 'tableaux' ? T('plan.tableaux') : T('plan.titre');
    var zone = ouvrirPanneau(titre, mode === 'portes' ? T('plan.portesAide') : mode === 'tableaux' ? T('plan.tableauxAide') : '', true);
    M.pan.type = 'plan';
    var C = M.C, c = creer('canvas', 'plan'), noms = creer('div', 'planNoms'), boite = creer('div');
    boite.style.position = 'relative';
    var large = Math.min(880, Math.max(260, Math.min(window.innerWidth - 48, (window.innerHeight - 150) * C.W / C.H)));
    var haut = Math.round(large * C.H / C.W), r = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(large * r); c.height = Math.round(haut * r);
    c.style.width = large + 'px'; c.style.height = haut + 'px';
    boite.style.width = large + 'px'; boite.style.margin = '0 auto';
    boite.appendChild(c); boite.appendChild(noms); zone.appendChild(boite);
    var info = creer('p', 'note'); info.style.color = 'var(--encre)'; zone.appendChild(info);
    var gp = c.getContext('2d'), nomsFaits = '';
    var dessiner = function (v) {
      if (!v.je) return;
      var je = v.je, taches = [], alertes = [], k;
      for (k = 0; k < je.tl.length; k++) if (!je.tl[k][2]) taches.push(C.taches[je.tl[k][0]].e[je.tl[k][1]]);
      if (v.sab.g === S.CHANDELLES && C.candelabre >= 0) alertes.push(C.candelabre);
      if (v.sab.g === S.HIBOUX && C.perchoir >= 0) alertes.push(C.perchoir);
      if (v.sab.g === S.CHAUDRON) { alertes.push(C.levA); alertes.push(C.levB); }
      gp.setTransform(r, 0, 0, r, 0, 0);
      var e = QJS.carte.plan(gp, large, haut, C, { moi: v.esprit || je.mi < 0 ? { x: je.x, y: je.y } : null, taches: mode === 'plan' ? taches : [], alertes: alertes, comptes: mode === 'plan' && v.plan ? v.plan : null,
        portes: mode === 'portes' ? v.portes : null, miroirs: je.r === ROLE.FARFADET && v.mode === 0 && v.R[R.MIROIRS] === 1, t: temps });
      if (mode === 'tableaux') {
        // Ceux que les tableaux-espions montrent.
        for (k = 0; k < v.persos.length; k++) {
          var pp = v.persos[k];
          if (pp.moi || pp.esprit) continue;
          try { QJS.dessin.embleme(gp, e.ox + (pp.x / U) * e.e, e.oy + (pp.y / U) * e.e, Math.max(7, e.e * 0.9), pp.co, {}); } catch (err) { /* dessin absent */ }
        }
      }
      var sig = mode + (mode === 'portes' ? v.portes.join(',') : '') + (v.tableaux ? 't' : '');
      if (sig !== nomsFaits) {
        nomsFaits = sig; vider(noms);
        for (k = 1; k < C.salles.length; k++) {
          var Sa = C.salles[k], x = e.ox + (Sa.x + Sa.w / 2) * e.e, y = e.oy + (Sa.y + Sa.h * 0.3) * e.e, el;
          if (mode === 'portes' && v.portes.indexOf(k) >= 0) {
            el = creer('button', 'btn petit vert', QJS.nomSalle(C, k));
            (function (k) { el.addEventListener('click', function () { ordre([OR.SABOTER, S.PORTES, k]); fermerPanneau(); }); })(k);
            y = e.oy + (Sa.y + Sa.h / 2) * e.e;
          } else el = creer('span', '', QJS.nomSalle(C, k) + (mode === 'tableaux' && C.cameras.indexOf(k) >= 0 ? ' ◉' : ''));
          el.style.left = x + 'px'; el.style.top = y + 'px';
          noms.appendChild(el);
        }
      }
      info.textContent = mode === 'plan' ? (v.plan ? T('plan.magique') : v.actions.outil >= 0 && v.sab.g === S.HIBOUX ? T('plan.brouille') : T('plan.legende')) : '';
      if (mode === 'tableaux' && je.ou !== G.TABLEAUX && v.t - M.pan.t0 > 6) fermerPanneau(true);
      if (mode === 'portes' && !v.portes.length) fermerPanneau(true);
    };
    M.pan.t0 = M.vue.t;
    M.pan.maj = dessiner;
    M.pan.fermer = function () { if (mode === 'tableaux') ordre([OR.OUTIL, 0]); };
    dessiner(M.vue);
  }

  // --- Mauvais tours du farfadet ---
  function ouvrirSabotages() {
    var v = M.vue, zone = ouvrirPanneau(T('sab.titre'), T('sab.aide')), gr = creer('div', 'sabChoix');
    M.pan.type = 'sab';
    var ajouter = function (icone, texte, note, f) {
      var b = creer('button', 'btn clair'); b.setAttribute('data-icone', icone);
      b.appendChild(creer('span', '', texte)); b.appendChild(creer('small', '', note));
      b.addEventListener('click', function () { QJS.jouerSon('clic'); f(); });
      gr.appendChild(b);
    };
    v.sabotages.forEach(function (k) {
      ajouter(k === S.CHANDELLES ? 'chandelles' : k === S.CHAUDRON ? 'chaudron' : 'hiboux', T('sab.' + k + '.nom'), T('sab.' + k + '.note'), function () { ordre([OR.SABOTER, k, 0]); fermerPanneau(); });
    });
    if (v.portes.length) ajouter('portes', T('sab.4.nom'), T('sab.4.note'), function () { ouvrirPlan('portes'); });
    zone.appendChild(gr);
    QJS.poserIcones(gr);
    M.pan.maj = function (v2) { if (!v2.sabotages.length && !v2.portes.length) fermerPanneau(true); };
  }

  // --- Registre des élèves ---
  function ouvrirRegistre() {
    var zone = ouvrirPanneau(T('registre.titre'), T('registre.aide'));
    M.pan.type = 'registre';
    var fait = '';
    M.pan.maj = function (v) {
      if (!v.registre) { if (v.t - M.pan.t0 > 6) fermerPanneau(true); return; }
      var sig = JSON.stringify(v.registre);
      if (sig === fait) return;
      fait = sig; vider(zone);
      v.registre.forEach(function (x) {
        var f = creer('div', 'fiche');
        f.appendChild(QJS.pastille(x.co, 30, { gris: x.v !== V.VIVANT }));
        var t = creer('div', 'txt'); t.appendChild(creer('b', '', QJS.nomCouleur(x.co)));
        t.appendChild(document.createTextNode(T(x.v === V.VIVANT ? 'registre.present' : x.v === V.GRENOUILLE ? 'registre.grenouille' : 'registre.renvoye')));
        f.appendChild(t); zone.appendChild(f);
      });
    };
    M.pan.t0 = M.vue.t;
    M.pan.maj(M.vue);
    if (!M.vue.registre) { var p = creer('p', '', T('plan.brouille')); zone.appendChild(p); }
  }

  // ------------------------------------------------------------------------------------------------
  // Actions
  // ------------------------------------------------------------------------------------------------
  function peutAgir() { return M && M.vue && M.vue.ph === PH.JEU && !M.pan && QJS.ecran === 'jeu'; }
  function utiliser() {
    if (!peutAgir() || !M.usage) return;
    var u = M.usage, C = M.C;
    QJS.jouerSon('clic');
    if (u.type === 'reparer') { stopperMarche(); ordre([OR.REPARER, u.p, 1]); }
    else if (u.type === 'tache') { stopperMarche(); ouvrirTache(u.p); }
    else if (u.type === 'cloche') ordre([OR.CLOCHE]);
    else if (u.type === 'outil') {
      var gq = C.postes[u.p].g;
      if (gq === G.PLAN) ouvrirPlan('plan');
      else if (gq === G.REGISTRE) ouvrirRegistre();
      else { ordre([OR.OUTIL, G.TABLEAUX]); ouvrirPlan('tableaux'); }
    }
  }
  function signaler() { if (peutAgir() && M.vue.actions.signaler) ordre([OR.SIGNALER]); }
  function jeterSort() { if (peutAgir() && M.vue.actions.sort >= 0) ordre([OR.SORT, M.vue.actions.sort]); }
  function saboter() { if (peutAgir() && (M.vue.sabotages.length || M.vue.portes.length)) { QJS.jouerSon('clic'); ouvrirSabotages(); } }
  function miroir() { if (peutAgir() && M.vue.actions.miroir >= 0) { stopperMarche(); ordre([OR.MIROIR, 1, M.vue.actions.miroir]); } }
  function pouvoir() { if (peutAgir() && M.vue.actions.pouvoir >= 0) ordre([OR.POUVOIR, M.vue.actions.pouvoir]); }
  function basculerPlan() { if (M && M.pan && M.pan.type === 'plan') fermerPanneau(); else if (peutAgir()) { QJS.jouerSon('clic'); ouvrirPlan('plan'); } }
  function basculerListe() { if (!M) return; M.listeOuverte = !M.listeOuverte; QJS.jouerSon('clic'); if (M.vue && M.vue.je) majListe(M.vue); }

  // ------------------------------------------------------------------------------------------------
  // Marcher : manette au doigt, clavier, toucher le sol
  // ------------------------------------------------------------------------------------------------
  function marchePermise() { return M && M.vue && M.vue.ph === PH.JEU && !M.pan && QJS.ecran === 'jeu' && M.vue.je && M.vue.je.mi < 0; }
  function envoyerDir(d) {
    if (!M || d === M.dirEnvoyee) return;
    var maintenant = performance.now();
    if (d !== 0 && maintenant - M.tEnvoi < 70) return;
    M.tEnvoi = maintenant; M.dirEnvoyee = d; M.dirVoulue = d; M.dsVoulu = -1;
    if (d) M.cible = null;
    ordre([OR.ALLER, d]);
  }
  function stopperMarche() { if (!M) return; if (M.dirEnvoyee) { M.dirEnvoyee = 0; ordre([OR.ALLER, 0]); } M.dirVoulue = 0; M.dsVoulu = -1; M.cible = null; doigt = null; montrer('manette', false); }
  function dirClavier() {
    var dx = (touches.ArrowRight || touches.KeyD ? 1 : 0) - (touches.ArrowLeft || touches.KeyA || touches.KeyQ ? 1 : 0);
    var dy = (touches.ArrowDown || touches.KeyS ? 1 : 0) - (touches.ArrowUp || touches.KeyW || touches.KeyZ ? 1 : 0);
    return dx || dy ? O.dirVers(dx, dy) : 0;
  }
  function majMarche() {
    if (!M) return;
    if (!marchePermise()) { if (M.dirEnvoyee && M.vue && M.vue.ph === PH.JEU && !M.pan) envoyerDir(0); return; }
    var d = dirClavier();
    if (doigt && doigt.manette) {
      var dx = doigt.x - doigt.x0, dy = doigt.y - doigt.y0, l = Math.sqrt(dx * dx + dy * dy);
      d = l < 14 ? 0 : (((O.dirVers(Math.round(dx), Math.round(dy)) - 1) >> 1) << 1) + 1;
    }
    envoyerDir(d);
  }
  cv.addEventListener('pointerdown', function (e) {
    if (!marchePermise() || doigt) return;
    QJS.demarrerSon();
    doigt = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), manette: false, souris: e.pointerType === 'mouse' };
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
  });
  cv.addEventListener('pointermove', function (e) {
    if (!doigt || e.pointerId !== doigt.id) return;
    doigt.x = e.clientX; doigt.y = e.clientY;
    var dx = doigt.x - doigt.x0, dy = doigt.y - doigt.y0, l = Math.sqrt(dx * dx + dy * dy);
    if (!doigt.manette && l > 12) { doigt.manette = true; var m = $('manette'); m.style.left = doigt.x0 + 'px'; m.style.top = doigt.y0 + 'px'; montrer(m, true); }
    if (doigt.manette) {
      var k = l > 46 ? 46 / l : 1;
      $('manette').firstChild.style.transform = 'translate(' + dx * k + 'px,' + dy * k + 'px)';
    }
  });
  function lacher(e) {
    if (!doigt || e.pointerId !== doigt.id) return;
    var d = doigt; doigt = null;
    montrer('manette', false); $('manette').firstChild.style.transform = '';
    if (d.manette) { envoyerDir(0); if (M) { M.dirVoulue = 0; if (M.dirEnvoyee) { M.dirEnvoyee = 0; ordre([OR.ALLER, 0]); } } return; }
    if (e.type === 'pointercancel' || !marchePermise() || performance.now() - d.t > 600) return;
    // Un simple toucher : aller là.
    var cam = M.cam, C = M.C, wx = Math.floor((d.x - cam.ox) / cam.s), wy = Math.floor((d.y - cam.oy) / cam.s);
    if (wx < 0 || wy < 0 || wx >= C.W || wy >= C.H) return;
    var cell = wy * C.W + wx;
    if (C.sol[cell] !== 1 && wy + 1 < C.H && C.sol[cell + C.W] === 1) cell += C.W;          // on a touché un meuble contre le mur : la case devant
    if (C.sol[cell] !== 1) return;
    M.cible = { x: (cell % C.W) * U + 128, y: ((cell / C.W) | 0) * U + 128 };
    M.dsVoulu = cell; M.dirVoulue = 0; M.dirEnvoyee = 0; M.tVers = M.vue.t;
    ordre([OR.VERS, cell]);
  }
  cv.addEventListener('pointerup', lacher);
  cv.addEventListener('pointercancel', lacher);
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  window.addEventListener('keydown', function (e) {
    if (e.repeat) { if (e.code.indexOf('Arrow') === 0 || e.code === 'Space') e.preventDefault(); return; }
    touches[e.code] = true;
    if (QJS.surTouche && QJS.surTouche(e)) { e.preventDefault(); return; }
    if (QJS.ecran !== 'jeu' || !M) return;
    var c = e.code;
    if (c.indexOf('Arrow') === 0 || c === 'Space') e.preventDefault();
    if (c === 'Escape' || c === 'KeyP') { if (M.pan) fermerPanneau(); else if (QJS.menus) QJS.menus.pause(); return; }
    if (M.vue && M.vue.ph === PH.REUNION) return;
    if (c === 'Space' || c === 'Enter' || c === 'KeyE') { if (M.usage && M.usage.type !== 'cloche') utiliser(); else if (M.vue && M.vue.actions && M.vue.actions.signaler) signaler(); }
    else if (c === 'KeyF') jeterSort();
    else if (c === 'KeyR') signaler();
    else if (c === 'KeyC' || c === 'KeyM') basculerPlan();
    else if (c === 'KeyT') basculerListe();
    else if (c === 'KeyX') saboter();
    else if (c === 'KeyV') miroir();
    else if (c === 'KeyB') pouvoir();
  });
  window.addEventListener('keyup', function (e) { touches[e.code] = false; });
  window.addEventListener('blur', function () { touches = {}; });

  function clic(id, f) { $(id).addEventListener('click', function () { QJS.demarrerSon(); f(); }); }
  clic('aUtiliser', utiliser); clic('aSignaler', signaler); clic('aSort', jeterSort); clic('aSaboter', saboter); clic('aMiroir', miroir); clic('aPouvoir', pouvoir);
  clic('bPlan', basculerPlan); clic('bListe', basculerListe);
  clic('panFermer', function () { QJS.jouerSon('clic'); fermerPanneau(); });
  clic('role', function () { if (M && M.vue && M.vue.ph !== PH.PREP) annonceRole(true); });
  clic('b-pause', function () { if (QJS.menus) QJS.menus.pause(); });

  // ------------------------------------------------------------------------------------------------
  // Réunion
  // ------------------------------------------------------------------------------------------------
  var PHRASES_VIVANT = [F.J_ETAIS, F.J_AI_VU, F.AVEC, F.TACHE, F.SUSPECT, F.ACCUSE_SORT, F.ACCUSE_MIROIR, F.SUIVAIT, F.INNOCENT, F.OU_ETAIS, F.CORPS, F.MENT, F.D_ACCORD, F.VOTE_POUR, F.PAS_MOI, F.PERSONNE, F.PASSER];
  var PHRASES_ESPRIT = [F.G_BRAVO, F.G_OH_NON, F.G_COURAGE, F.G_SAVAIS];

  function choixDom(genre, val) {
    if (genre === 1) return qui(val);
    if (genre === 2) return gras(QJS.nomSalle(M.C, val));
    if (genre === 3) return gras(nomTache(val));
    return document.createTextNode('');
  }
  function phraseDom(f, a, b) {
    var fam = D.FAMILLES[f] || [0, 0];
    return composer(T('phrase.' + f), { a: choixDom(fam[0], a), b: choixDom(fam[1], b) });
  }
  function phraseATrous(f) { return T('phrase.' + f).replace(/\{\w+\}/g, '…'); }

  function majReunion(v) {
    var re = v.reu, C = M.C, je = v.je, vivant = je.v === V.VIVANT, k;
    if (!M.reu || M.reu.id !== re.id) {
      M.reu = { id: re.id, famille: 0, a: -1, etape: 0, vise: -1, nbDit: 0, bulles: {}, sieges: {}, ph: -1, tEnvoi: 0 };
      M.cles = {};
      montrer('reunion', true); montrer('annonce', false);
      // Titre
      var ti = $('reuTitre'); vider(ti);
      if (re.co >= 0) ti.appendChild(composer(T('reu.trouve'), { a: qui(re.par), b: qui(re.co), c: gras(QJS.nomSalle(C, re.sa)) }));
      else ti.appendChild(composer(T('reu.cloche'), { a: qui(re.par) }));
      // Table : un siège par personnage
      var gr = $('reuGrille'); vider(gr);
      v.liste.forEach(function (x) {
        var s = creer('button', 'siege' + (x.moi ? ' moi' : ''));
        s.appendChild(QJS.pastille(x.co, 36, { gris: x.sort !== V.VIVANT }));
        var nom = creer('span', 'nom'); nom.appendChild(document.createTextNode(QJS.nomCouleur(x.co) + (x.moi ? ' ' + T('reu.toi') : '')));
        nom.appendChild(creer('small', '', '')); s.appendChild(nom);
        s.appendChild(creer('span', 'marque'));
        s.addEventListener('click', function () { viser(x.c); });
        gr.appendChild(s);
        M.reu.sieges[x.c] = s;
      });
      vider($('reuJournal'));
      $('reuJournal').appendChild(creer('div', 'vide', T('reu.journalVide')));
    }
    var mr = M.reu;
    // Phase et sablier
    var total = re.ph === RE.DEBAT ? v.R[R.DEBAT] * 10 : re.ph === RE.VOTE ? v.R[R.VOTE] * 10 : re.ph === RE.ANNONCE ? 30 : (re.res >= 0 ? 70 : 45);
    $('reuTemps').style.width = Math.max(0, 100 - (re.t * 100) / total) + '%';
    if (re.ph !== mr.ph) {
      mr.ph = re.ph; mr.famille = 0; mr.vise = -1;
      $('reuPhase').textContent = T('reu.phase.' + re.ph);
      if (re.ph === RE.VOTE) QJS.jouerSon('compte');
      peindreBas(v);
    }
    // Sièges
    var voix = re.vx, verdict = re.ph === RE.VERDICT;
    v.liste.forEach(function (x) {
      var s = mr.sieges[x.c];
      if (!s) return;
      var et = null;
      for (k = 0; k < re.etats.length; k++) if (re.etats[k].c === x.c) et = re.etats[k];
      var hors = x.sort !== V.VIVANT, renvoi = verdict && re.res === x.c;
      var sig = [hors, renvoi, et && et.aVote, et && et.pret, re.ph, mr.vise === x.c, verdict ? voix[x.c] : 0, x.role].join('|');
      if (s._sig === sig) return;
      s._sig = sig;
      s.className = 'siege' + (x.moi ? ' moi' : '') + (hors && !renvoi ? ' hors' : '') + (renvoi ? ' renvoi' : '') + (mr.vise === x.c ? ' vise' : '');
      var petit = s.querySelector('small'), marque = s.querySelector('.marque');
      vider(marque);
      var role = x.role === ROLE.FARFADET && !x.moi && je.r === ROLE.FARFADET && v.mode === 0 ? T('reu.complice') : '';
      petit.textContent = hors && !renvoi ? T(x.sort === V.GRENOUILLE ? 'reu.grenouille' : 'reu.renvoye') : role;
      if (verdict) {
        if (!v.R[R.ANONYME]) re.etats.forEach(function (o) { if (o.cible === x.c) marque.appendChild(QJS.pastille(coDe(o.c), 16)); });
        else if (voix[x.c] > 0) marque.appendChild(creer('span', 'voix', '×' + voix[x.c]));
      } else if (!hors && et && ((re.ph === RE.VOTE && et.aVote) || (re.ph === RE.DEBAT && et.pret))) marque.appendChild(creer('span', 'coche', '✓'));
    });
    // Journal : les nouvelles phrases
    var jo = $('reuJournal');
    if (re.dit.length > mr.nbDit) {
      if (mr.nbDit === 0) vider(jo);
      for (k = mr.nbDit; k < re.dit.length; k++) {
        var d = re.dit[k], li = creer('div', 'ligne' + (d[1] >= F.G_BRAVO ? ' esprit' : ''));
        li.appendChild(qui(d[0])); li.appendChild(document.createTextNode(QJS.deuxPoints())); li.appendChild(phraseDom(d[1], d[2], d[3]));
        jo.appendChild(li);
        bulle(d[0], d[1], d[2], d[3]);
      }
      mr.nbDit = re.dit.length;
      jo.scrollTop = jo.scrollHeight;
    }
    // Bas : ce que je peux faire
    if (cle('reuBas', [re.ph, je.np, je.vo, je.pr, mr.famille, mr.etape, mr.vise, vivant].join('|'))) peindreBas(v);
    if (verdict && cle('verdict', re.id)) {
      var ve = $('reuVerdict'); vider(ve);
      if (re.res >= 0) {
        ve.appendChild(composer(T('reu.verdict.renvoi'), { a: qui(re.res) }));
        var cible = v.liste.filter(function (x) { return x.c === re.res; })[0];
        if (cible && cible.role >= 0 && v.R[R.REVELER]) { ve.appendChild(creer('br')); ve.appendChild(document.createTextNode(T(cible.role === ROLE.FARFADET ? 'reu.verdict.farfadet' : 'reu.verdict.apprenti'))); }
        if (re.res === v.moi) QJS.vibrer(300);
      } else ve.textContent = T(re.eg ? 'reu.verdict.egalite' : 'reu.verdict.personne');
    }
  }
  function bulle(c, f, a, b) {
    var s = M.reu.sieges[c];
    if (!s) return;
    var vieille = s.querySelector('.parle');
    if (vieille) s.removeChild(vieille);
    var el = creer('span', 'parle'); el.appendChild(phraseDom(f, a, b));
    s.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3600);
  }
  function viser(c) {
    if (!M || !M.reu || !M.vue.reu) return;
    var v = M.vue, re = v.reu, je = v.je;
    if (re.ph !== RE.VOTE || je.v !== V.VIVANT || je.vo !== -2 || c === v.moi) return;
    var x = v.liste.filter(function (y) { return y.c === c; })[0];
    if (!x || x.sort !== V.VIVANT) return;
    QJS.jouerSon('clic');
    M.reu.vise = M.reu.vise === c ? -1 : c;
    majReunion(v);
  }
  function dire(f, a, b) {
    var now = performance.now();
    if (now - M.reu.tEnvoi < 500) return;
    M.reu.tEnvoi = now;
    ordre([OR.DIRE, f, a || 0, b || 0]);
    M.reu.famille = 0; M.reu.etape = 0;
    peindreBas(M.vue);
  }
  function peindreBas(v) {
    var re = v.reu, mr = M.reu, je = v.je, vivant = je.v === V.VIVANT, C = M.C;
    var zp = $('reuPhrases'), zc = $('reuChoix'), info = $('reuInfo');
    var debat = re.ph === RE.DEBAT, vote = re.ph === RE.VOTE, verdict = re.ph === RE.VERDICT;
    montrer('reuVerdict', verdict);
    montrer('reuPret', debat && vivant); $('reuPret').disabled = !!je.pr;
    montrer('reuPasser', vote && vivant && je.vo === -2);
    montrer('reuVoter', vote && vivant && je.vo === -2);
    var bv = $('reuVoter'); bv.disabled = mr.vise < 0; vider(bv);
    if (mr.vise >= 0) bv.appendChild(composer(T('reu.voterPour'), { a: qui(mr.vise) })); else bv.textContent = T('reu.voter');
    var parler = (debat || (vote && !vivant)) && je.np > 0 && (vivant ? !je.pr : true);
    montrer(zp, parler && !mr.famille); montrer(zc, parler && !!mr.famille);
    info.textContent = verdict ? '' : re.ph === RE.ANNONCE ? T('reu.info.annonce')
      : !vivant ? T('reu.info.esprit')
        : vote ? (je.vo === -2 ? T('reu.info.vote') : T('reu.info.aVote'))
          : je.pr ? T('reu.info.pret') : je.np > 0 ? T('reu.info.debat', { n: je.np }) : T('reu.info.plusRien');
    if (!parler) return;
    if (!mr.famille) {
      if (cle('phrasesListe', vivant ? 'v' : 'e')) {
        vider(zp);
        (vivant ? PHRASES_VIVANT : PHRASES_ESPRIT).forEach(function (f) {
          if (f === F.CORPS && re.co < 0) return;
          var b = creer('button', 'btn', phraseATrous(f));
          b.addEventListener('click', function () {
            QJS.jouerSon('clic');
            var fam = D.FAMILLES[f];
            if (!fam[0]) { dire(f, 0, 0); return; }
            mr.famille = f; mr.etape = 0; mr.a = -1;
            peindreBas(M.vue);
          });
          zp.appendChild(b);
        });
      }
      return;
    }
    // Choix d'un mot de la phrase (couleur, salle ou tâche)
    var fam = D.FAMILLES[mr.famille], genre = fam[mr.etape];
    vider(zc);
    var tete = creer('div'); tete.id = 'reuChoixTitre';
    var apercu = creer('span');
    apercu.appendChild(composer(T('phrase.' + mr.famille), { a: mr.etape > 0 ? choixDom(fam[0], mr.a) : gras('…'), b: gras('…') }));
    tete.appendChild(apercu);
    var x = creer('button', 'btn petit', '✕'); x.style.flex = 'none'; x.style.minWidth = '44px';
    x.addEventListener('click', function () { mr.famille = 0; mr.etape = 0; peindreBas(M.vue); });
    tete.appendChild(x); zc.appendChild(tete);
    var choisir = function (val) {
      QJS.jouerSon('clic');
      if (mr.etape === 0 && fam[1]) { mr.a = val; mr.etape = 1; peindreBas(M.vue); return; }
      if (mr.etape === 0) dire(mr.famille, val, 0); else dire(mr.famille, mr.a, val);
    };
    var bouton = function (contenu, val) {
      var b = creer('button', 'btn'); if (typeof contenu === 'string') b.textContent = contenu; else b.appendChild(contenu);
      b.addEventListener('click', function () { choisir(val); });
      zc.appendChild(b);
    };
    if (genre === 1) v.liste.forEach(function (y) { if (!y.moi) bouton(QJS.etiquette(y.co), y.c); });
    else if (genre === 2) { for (var k = 1; k < C.salles.length; k++) bouton(QJS.nomSalle(C, k), k); bouton(QJS.nomSalle(C, 0), 0); }
    else {
      var vus = {};
      je.tl.forEach(function (t) { C.taches[t[0]].e.forEach(function (p) { var gq = C.postes[p].g; if (!vus[gq]) { vus[gq] = 1; bouton(nomTache(gq), gq); } }); });
    }
  }
  clic('reuPret', function () { QJS.jouerSon('clic'); ordre([OR.PRET]); });
  clic('reuPasser', function () { QJS.jouerSon('clic'); P.stats.votes++; ordre([OR.VOTER, D.CAMPS]); });
  clic('reuVoter', function () { if (M && M.reu && M.reu.vise >= 0) { P.stats.votes++; ordre([OR.VOTER, M.reu.vise]); M.reu.vise = -1; } });

  // ------------------------------------------------------------------------------------------------
  // Dessin
  // ------------------------------------------------------------------------------------------------
  function taille() {
    var w = window.innerWidth, h = window.innerHeight, r = Math.min(2, window.devicePixelRatio || 1);
    if (w === W && h === H && r === DPR) return;
    W = w; H = h; DPR = r;
    cv.width = Math.round(w * r); cv.height = Math.round(h * r);
  }
  function fondMenu() {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    var fait = false;
    try { if (QJS.dessin && QJS.dessin.affiche) { QJS.dessin.affiche(g, W, H, temps, { menu: true }); fait = true; } } catch (e) { fait = false; }
    if (!fait) {
      var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2c2350'); gr.addColorStop(1, '#140e2b');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,0.7)';
      for (var i = 0; i < 60; i++) { var x = (i * 197.3) % W, y = (i * 91.7) % (H * 0.7), a = 0.4 + 0.6 * Math.abs(Math.sin(temps * 0.8 + i)); g.globalAlpha = a; g.fillRect(x, y, 2, 2); }
      g.globalAlpha = 1;
    }
  }
  function interp(a, b, t) { return a + (b - a) * t; }
  function dessinerMonde(alpha) {
    var v = M.vue, C = M.C;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!v || v.ph === PH.PREP || !C || !v.je) { fondMenu(); return; }
    if (v.ph === PH.REUNION) return;                      // la table de réunion couvre tout
    var s = Math.max(34, Math.min(104, Math.round(Math.sqrt(W * H) / 11))), k, p;
    var mx = interp(M.predPrec.x, M.pred.x, alpha), my = interp(M.predPrec.y, M.pred.y, alpha);
    // La vue suit mon personnage, sans sortir de la carte quand elle est plus grande que l'écran.
    var cx = mx, cy = my, demiL = (W / s / 2) * U, demiH = (H / s / 2) * U;
    cx = C.W * U <= demiL * 2 ? C.W * U / 2 : Math.max(demiL, Math.min(C.W * U - demiL, cx));
    cy = C.H * U <= demiH * 2 ? C.H * U / 2 : Math.max(demiH - U * 0.6, Math.min(C.H * U - demiH + U * 0.9, cy));
    var sprites = [];
    for (k = 0; k < v.corps.length; k++) { p = v.corps[k]; sprites.push({ type: 'corps', x: p.x, y: p.y, co: p.co, ch: p.ch }); }
    for (k = 0; k < v.persos.length; k++) {
      p = v.persos[k];
      var x = p.x, y = p.y, a = M.posPrec[p.cle];
      if (p.moi) { x = mx; y = my; } else if (a) { x = interp(a.x, p.x, alpha); y = interp(a.y, p.y, alpha); }
      var marche = p.moi ? (M.pred.x !== M.predPrec.x || M.pred.y !== M.predPrec.y) : p.marche;
      sprites.push({ type: 'perso', x: x, y: y, co: p.co, ch: p.ch, fa: p.fa, dir: M.face[p.cle] || 1, pas: marche ? temps * 9 : 0, esprit: p.esprit,
        alpha: p.cache ? 0.4 : p.esprit ? 0.62 : 1, anneau: p.moi ? 'rgba(255,255,255,0.9)' : p.allie ? '#4fd08a' : p.chasseur ? '#ff5a5f' : null, bulle: p.occupe >= 0 && !p.moi && !p.esprit, geste: p.occupe >= 0 ? 1 : 0 });
    }
    var actifs = {}, je = v.je;
    if (v.ph === PH.JEU) {
      for (k = 0; k < je.tl.length; k++) if (!je.tl[k][2]) actifs[C.taches[je.tl[k][0]].e[je.tl[k][1]]] = 1;
      if (v.sab.g === S.CHANDELLES && C.candelabre >= 0) actifs[C.candelabre] = 1;
      if (v.sab.g === S.HIBOUX && C.perchoir >= 0) actifs[C.perchoir] = 1;
      if (v.sab.g === S.CHAUDRON) { actifs[C.levA] = 1; actifs[C.levB] = 1; }
    }
    var maintenant = performance.now(), effets = [];
    for (k = M.effets.length - 1; k >= 0; k--) {
      var ef = M.effets[k], pr = (maintenant - ef.t0) / ef.duree;
      if (pr >= 1) M.effets.splice(k, 1); else effets.push({ nom: ef.nom, x: ef.x, y: ef.y, p: pr });
    }
    var cam = QJS.carte.dessiner(g, W, H, { C: C, id: v.ca, cx: cx, cy: cy, s: s, t: temps, oeil: { x: mx, y: my }, rayon: v.rayon, pf: v.pf, sprites: sprites, actifs: actifs, faits: {},
      miroirsActifs: je.r === ROLE.FARFADET && v.mode === 0 && v.R[R.MIROIRS] === 1, eteint: v.sab.g === S.CHANDELLES, effets: effets, cameras: v.tableaux || null, cible: M.cible });
    M.cam = { ox: cam.ox, oy: cam.oy, s: s };
    if (v.ph !== PH.JEU) return;
    // Par-dessus l'ombre : cible du sort, flèches vers mes tâches et les réparations, grenouille qui coasse.
    var ecran = function (px, py) { return { x: cam.ox + (px / U) * s, y: cam.oy + (py / U) * s }; };
    var cibleDe = v.actions.sort >= 0 ? v.actions.sort : v.actions.pouvoir;
    if (cibleDe >= 0 && M.pos[cibleDe]) {
      var pc = ecran(M.pos[cibleDe].x, M.pos[cibleDe].y);
      g.strokeStyle = v.actions.sort >= 0 ? 'rgba(79,208,138,0.95)' : 'rgba(111,195,255,0.95)'; g.lineWidth = 3; g.setLineDash([8, 6]); g.lineDashOffset = -temps * 30;
      g.beginPath(); g.ellipse(pc.x, pc.y + s * 0.2, s * 0.5, s * 0.26, 0, 0, 6.2832); g.stroke(); g.setLineDash([]);
    }
    var marge = 34, haut = 70, fleches = 0;
    var fleche = function (px, py, couleur, rayonMax) {
      var e = ecran(px, py), dedans = e.x > marge && e.x < W - marge && e.y > haut && e.y < H - marge;
      var dxm = px - mx, dym = py - my, vu = v.rayon === 0 || dxm * dxm + dym * dym < v.rayon * v.rayon;
      if (dedans && (vu || !rayonMax)) return;
      var ax = Math.max(marge, Math.min(W - marge, e.x)), ay = Math.max(haut, Math.min(H - marge, e.y));
      if (dedans) { ax = e.x; ay = e.y; }
      var ang = Math.atan2(e.y - H / 2, e.x - W / 2), batt = 1 + 0.12 * Math.sin(temps * 6 + fleches);
      g.save(); g.translate(ax, ay);
      if (!dedans) g.rotate(ang);
      g.fillStyle = couleur; g.strokeStyle = '#1b1230'; g.lineWidth = 2.5;
      g.beginPath();
      if (dedans) g.arc(0, 0, 8 * batt, 0, 6.2832); else { g.moveTo(14 * batt, 0); g.lineTo(-9, -10 * batt); g.lineTo(-4, 0); g.lineTo(-9, 10 * batt); g.closePath(); }
      g.fill(); g.stroke(); g.restore();
      fleches++;
    };
    if (!(je.r === ROLE.FARFADET && v.esprit)) for (k = 0; k < je.tl.length; k++) if (!je.tl[k][2]) { var Pt = C.postes[C.taches[je.tl[k][0]].e[je.tl[k][1]]]; fleche(Pt.px, Pt.py, '#ffe14d', true); }
    if (v.sab.g === S.CHANDELLES && C.candelabre >= 0) fleche(C.postes[C.candelabre].px, C.postes[C.candelabre].py, '#ff5a5f', true);
    if (v.sab.g === S.HIBOUX && C.perchoir >= 0) fleche(C.postes[C.perchoir].px, C.postes[C.perchoir].py, '#ff5a5f', true);
    if (v.sab.g === S.CHAUDRON) { fleche(C.postes[C.levA].px, C.postes[C.levA].py, '#ff5a5f', true); fleche(C.postes[C.levB].px, C.postes[C.levB].py, '#ff5a5f', true); }
    // Coassement entendu à travers un mur : des ondes vertes à l'endroit du bruit.
    for (k = 0; k < v.coas.length; k++) {
      var ec = ecran(v.coas[k].x, v.coas[k].y), onde = (temps * 0.9 + k * 0.4) % 1;
      var ex = Math.max(marge, Math.min(W - marge, ec.x)), ey = Math.max(haut, Math.min(H - marge, ec.y));
      g.strokeStyle = 'rgba(79,208,138,' + (1 - onde) + ')'; g.lineWidth = 3;
      g.beginPath(); g.arc(ex, ey, 8 + onde * 26, 0, 6.2832); g.stroke();
      g.beginPath(); g.arc(ex, ey, 4 + onde * 13, 0, 6.2832); g.stroke();
    }
  }

  var dernier = 0;
  function boucle(ts) {
    requestAnimationFrame(boucle);
    var dt = Math.min(0.1, (ts - dernier) / 1000 || 0); dernier = ts;
    temps += dt;
    taille();
    if (document.body.classList.contains('affiche')) return;
    if (annonceFin && performance.now() > annonceFin) { annonceFin = 0; montrer('annonce', false); }
    var pa = partie();
    if (M && pa && pa.etat && (QJS.ecran === 'jeu' || QJS.ecran === 'pause')) {
      try {
        if (pa.etat.t !== M.tVue) surTick();
        majMarche();
        dessinerMonde(Math.max(0, Math.min(1, pa.alpha ? pa.alpha() : 1)));
      } catch (e) {
        if (!boucle.erreur) { boucle.erreur = true; setTimeout(function () { throw e; }, 0); }
      }
    } else fondMenu();
  }

  QJS.jeu = {
    M: null, entrer: entrer, quitter: quitter, annonceRole: annonceRole, fermerPanneau: fermerPanneau, toast: toast,
    demarrer: function () { taille(); requestAnimationFrame(boucle); },
    // Pour les images du jeu : une vue calculée tout de suite, sans attendre la boucle.
    forcer: function () { if (M && partie() && partie().etat) { M.tVue = -1; surTick(); M.predPrec = M.pred; M.posPrec = M.pos; } },
    ouvrirPlan: ouvrirPlan, ouvrirTache: ouvrirTache,
  };
})();
