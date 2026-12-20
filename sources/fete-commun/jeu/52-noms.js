/*
 * 52-noms : pseudos des joueurs, pour un jeu qui les demande (F.regles.pseudos = true ; rien sinon).
 *  - En ligne, la recherche demande les pseudos (noms: 1 dans partie.chercher : 60-menus). Le lanceur les
 *    fait suivre dans ses messages jel-tr (docs/cadrage-temps-reel.md, section 26) : « attente » (joueurs
 *    réunis dans le salon : noms, moi) et « trouve » (un nom par camp, null pour un robot ou un joueur sans
 *    pseudo, et la graine de la partie). Le moteur ignore ces champs : on les lit ici.
 *  - Au début de la partie (figer), chaque camp reçoit son nom pour toute la partie : le pseudo reçu, sinon
 *    un prénom inventé tiré de la graine (le même sur tous les appareils), parfois « Joueur <nombre> » comme
 *    un vrai joueur sans pseudo. Un joueur qui s'en va garde son nom (le robot qui le remplace aussi) : on ne
 *    regarde jamais e.ctl ici. Les robots ne sont dévoilés qu'au bilan (devoile).
 *  - Pendant la partie, une étiquette suit chaque personnage, à l'endroit que donne la scène :
 *    F.scene.positionEcran(e, camp) → { x, y } (pixels de la fenêtre, au-dessus de la tête) ou null (caché).
 * Aucun texte libre : un pseudo est un texte court affiché par textContent.
 */
(function () {
  'use strict';
  var F = window.FETE, T = F.T, O = F.O;

  // Prénoms des robots : courts, lisibles dans les cinq langues, aucun personnage connu.
  var PRENOMS = ['Lilo', 'Tibo', 'Nino', 'Maé', 'Kenzo', 'Zoé', 'Timéo', 'Lina', 'Noa', 'Sacha', 'Milo', 'Inès',
    'Malo', 'Romy', 'Eliot', 'Jade', 'Gabin', 'Nour', 'Sohan', 'Lou', 'Basile', 'Alba', 'Ilyes', 'Cléo',
    'Yanis', 'Elsa', 'Loan', 'Mila', 'Robin', 'Selma', 'Hugo', 'Anouk', 'Nael', 'Iris', 'Axel', 'Lya',
    'Pixel', 'Zigzag', 'Comète', 'Tornade', 'Fusée', 'Volt', 'Ninja77', 'Kiwi', 'Grizzli', 'Orbit',
    'Nova', 'Ricochet', 'Turbo', 'Mistral', 'Galet', 'Flash', 'Pépite', 'Lynx', 'Zéphyr', 'Cosmo'];

  function actif() { return !!(F.regles && F.regles.pseudos); }
  function pseudo(x) { return typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) : ''; }
  // Mélangeur entier (hasard du dessin, jamais celui de la simulation).
  function suivant(h) { h = (h + 0x6d2b79f5) | 0; var t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; }

  var salon = { noms: [], moi: -1 };          // joueurs réunis (message « attente »)
  var recu = { noms: null, graine: 0 };       // message « trouve »
  var table = null;                            // noms de la partie, un par camp
  var couche = null, etiq = [];               // étiquettes au-dessus des personnages

  window.addEventListener('message', function (ev) {
    if (!actif() || ev.source !== window.parent) return;
    var d = ev.data;
    if (!d || d.type !== 'jel-tr') return;
    if (d.etat === 'attente') {
      salon.noms = Array.isArray(d.noms) ? d.noms.slice(0, 8).map(pseudo) : [];
      salon.moi = Array.isArray(d.noms) && Number.isInteger(d.moi) ? d.moi : -1;
      if (F.noms.surSalon) F.noms.surSalon();
    } else if (d.etat === 'trouve') {
      recu.noms = Array.isArray(d.noms) ? d.noms.slice(0, 8).map(pseudo) : null;
      recu.graine = d.graine >>> 0;
    }
  });

  // Noms de n camps : pseudos reçus, sinon des noms inventés tirés de la graine, sans doublon.
  function inventer(graine, noms, n) {
    var pris = {}, out = [], h = (graine >>> 0) ^ 0x5bd1e995, c, essai, t;
    for (c = 0; c < n; c++) if (noms[c]) pris[noms[c].toLowerCase()] = 1;
    for (c = 0; c < n; c++) {
      if (noms[c]) { out.push(noms[c]); continue; }
      t = '';
      for (essai = 0; essai < 40 && !t; essai++) {
        h = suivant(h);
        // Un robot sur cinq environ porte un nom de joueur sans pseudo, comme beaucoup de vrais joueurs.
        var x = h % 5 === 0 ? T('nom.numero', { n: 1000 + (h >>> 3) % 99000 }) : PRENOMS[(h >>> 3) % PRENOMS.length];
        if (!pris[x.toLowerCase()]) t = x;
      }
      if (!t) t = T('nom.numero', { n: c + 1 });
      pris[t.toLowerCase()] = 1;
      out.push(t);
    }
    return out;
  }

  function vider() {
    for (var i = 0; i < etiq.length; i++) if (etiq[i] && etiq[i].parentNode) etiq[i].parentNode.removeChild(etiq[i]);
    etiq = [];
    if (couche && couche.parentNode) couche.parentNode.removeChild(couche);
    couche = null;
  }

  F.noms = {
    actif: actif,
    // Nouvelle recherche : on oublie le salon et la partie d'avant.
    oublier: function () { salon = { noms: [], moi: -1 }; recu = { noms: null, graine: 0 }; },
    // Début d'une partie (évènement « debut ») : graine et pseudos reçus en ligne, sinon graine locale.
    figer: function (e, enLigne, graineLocale) {
      table = null;
      if (!actif() || !e) return;
      var noms = [], n = e.nc || 0;
      for (var c = 0; c < n; c++) noms.push(enLigne && recu.noms && recu.noms[c] ? recu.noms[c] : '');
      table = inventer(enLigne ? recu.graine : (graineLocale >>> 0), noms, n);
    },
    nom: function (c) { return table && table[c] ? table[c] : ''; },
    // Bilan : le nom, et ce qu'il était (robot ou vrai joueur, en ligne seulement).
    devoile: function (e, c, moi, enLigne) {
      if (c === moi) return T('nom.toi');
      var q = F.quiEst(e, c, moi, enLigne), nm = F.noms.nom(c);
      return nm ? (q ? nm + ' · ' + q : nm) : q;
    },
    // Salon : un texte par joueur réuni (moi : « Toi »).
    salon: function (n) {
      var l = [];
      for (var i = 0; i < n; i++) l.push(i === salon.moi ? T('nom.toi') : salon.noms[i] || T('nom.joueur'));
      return salon.noms.length ? l : null;
    },
    surSalon: null,
    // Étiquettes, à chaque image (50-partie).
    peindre: function (e, M) {
      if (!actif() || !e || !M || !F.scene.positionEcran) return;
      var parent = document.getElementById('etiquettes');
      if (!parent) return;
      if (!couche || couche.parentNode !== parent) { vider(); couche = F.creer('div', 'noms'); parent.appendChild(couche); }
      var cache = e.ph === O.PH_CHOIX || e.ph === 3, vus = [], c, i, j;
      for (c = 0; c < e.nc; c++) {
        var el = etiq[c];
        if (!el) { el = etiq[c] = F.creer('div', 'etiq3d nom'); el.vu = ''; el.dy = 0; couche.appendChild(el); }
        var p = cache || !e.ac[c] ? null : F.scene.positionEcran(e, c);
        if (!p) { if (el.vu !== 'non') { el.style.display = 'none'; el.vu = 'non'; el.dy = 0; } continue; }
        var moi = c === M.moi, texte = moi ? T('nom.toi') : F.noms.nom(c) || F.nomCamp(e, c, M.moi);
        var cle = texte + '|' + F.couleur(e, c) + '|' + moi;
        if (el.cle !== cle) {
          el.cle = cle;
          el.textContent = texte;
          el.className = 'etiq3d nom' + (moi ? ' moi' : '');
          el.style.color = moi ? '' : F.css(F.couleur(e, c));
          el.l = 0;
        }
        if (el.vu !== 'oui') { el.style.display = 'block'; el.vu = 'oui'; }
        vus.push({ el: el, x: p.x, y: p.y, moi: moi });
      }
      // Personnages serrés : les étiquettes ne se recouvrent pas. « Toi » garde sa place, puis les
      // plus proches du bas de l'écran ; une étiquette qui en touche une déjà placée monte au-dessus.
      // Le décalage suit en douceur (pas de saut d'une image à l'autre quand l'ordre change).
      for (i = 0; i < vus.length; i++) if (!vus[i].el.l) { vus[i].el.l = vus[i].el.offsetWidth || 60; vus[i].el.h = vus[i].el.offsetHeight || 18; }
      vus.sort(function (a, b) { return a.moi !== b.moi ? (a.moi ? -1 : 1) : b.y - a.y; });
      var places = [];
      for (i = 0; i < vus.length; i++) {
        var v = vus[i], w = v.el.l, h = v.el.h, y = v.y, bouge = true;
        for (var tour = 0; bouge && tour < 10; tour++) {
          bouge = false;
          for (j = 0; j < places.length; j++) {
            var q = places[j];
            if (Math.abs(v.x - q.x) < (w + q.w) / 2 + 2 && y - h < q.y && q.y - q.h < y) { y = q.y - q.h - 1; bouge = true; }
          }
        }
        places.push({ x: v.x, y: y, w: w, h: h });
        v.el.dy += (y - v.y - v.el.dy) * 0.35;
        if (Math.abs(y - v.y - v.el.dy) < 0.5) v.el.dy = y - v.y;
        v.el.style.transform = 'translate(' + Math.round(v.x) + 'px,' + Math.round(v.y + v.el.dy) + 'px) translate(-50%, -100%)';
      }
    },
    vider: function () { vider(); table = null; },
  };
})();
