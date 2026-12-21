  /* Passerelles de Verre — simulation, partie 3 : les robots.
     Un robot connaît les dalles qu'il a retenues (chemin montré, rappels, dalles allumées par les autres,
     dalles déjà foulées) : il les enchaîne, un saut à la fois, après un temps de réaction. Devant une dalle
     inconnue, il doute un instant, attend le rappel s'il arrive bientôt (les forts attendent plus longtemps),
     puis tente sa chance parmi les dalles voisines qui restent (ni le vide, ni un trou, ni la dalle d'où il
     vient). Les plus faibles font parfois un faux pas sur une dalle qu'ils connaissent : la voisine. Il
     envoie le même ordre qu'un joueur ([2, direction]) ; il ne se bloque jamais (une dalle voisine reste
     toujours possible : la bonne). */

  // Directions des sauts possibles depuis la position i : la dalle suivante du chemin, les dalles pièges
  // intactes, l'arrivée (jamais le vide, un trou, le balcon ni la dalle précédente). Résultat dans DIRS.
  var DIRS = [0, 0, 0, 0];
  function candidats(e, i) {
    var n = 0;
    for (var d = 1; d <= 4; d++) {
      var r = cibleDepuis(e, i, d);
      if (r === ARRIVEE || r >= PIEGE || (r >= 0 && r > i)) DIRS[n++] = d;
    }
    return n;
  }
  // Quelqu'un se tient-il sur la dalle i (il ne saute pas, il ne tombe pas) ?
  function quelquUnSur(e, i, moi) {
    for (var o = 0; o < e.nc; o++) if (o !== moi && e.ac[o] && e.pi[o] === i && !e.sf[o] && !e.tb[o]) return true;
    return false;
  }
  // La dalle i est-elle sûre aux yeux du robot c, au tick k ?
  function sure(e, c, i, k) {
    if (i <= 0 || i >= e.lp) return true;               // la dalle d'entrée, l'arrivée
    return connait(e, c, i) || e.li[i] > k || quelquUnSur(e, i, c);
  }

  function bot(e, c, niveau, alea) {
    var k = tick(e);
    if (e.ph !== 1 || !libre(e, c) || e.bf[c] || k < e.rw[c]) return [];
    var i = e.pi[c], pf = profil(e, c), d = directionVers(e, i, i + 1);
    if (!d) return [];
    var n = candidats(e, i);
    if (sure(e, c, i + 1, k) || n <= 1) {
      e.hs[c] = 0;
      if (pf.err && n > 1 && alea(1000) < pf.err) {
        // Faux pas : la dalle d'à côté.
        var f = DIRS[alea(n)];
        if (f !== d) return [[2, f]];
      }
      return [[2, d]];
    }
    // Dalle inconnue : on doute (chacun son temps : des robots de même force ne sautent pas tous ensemble),
    // on attend le rappel s'il vient bientôt, puis on tente.
    if (!e.hs[c]) e.hs[c] = k + alea(12);
    var attente = k - e.hs[c];
    if (attente < pf.doute) return [];
    // Le rappel de ce tick n'est pas encore passé (il vient après les robots) : il compte comme tout proche.
    var pr = prochainRappel(e, k);
    if (pr === RAPPEL && k - e.t0 >= RAPPEL) pr = 0;
    if (attente < pf.pat && pr <= pf.pat - attente) return [];
    e.hs[c] = 0;
    return [[2, DIRS[alea(n)]]];
  }
