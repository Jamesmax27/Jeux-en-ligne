
  // ==========================================================================
  // VOLEUR D'ESSAI (contrôles seulement) : il va à l'objet le plus proche, ouvre ce qu'il faut, remplit son sac,
  // le vide à l'extraction et finit par partir. Il ne se cache de personne : il se fait souvent prendre.
  // paisible : il fait les cent pas près de la camionnette (la partie dure).
  // Ne modifie jamais l'état ; son hasard (alea) n'est pas celui de l'état.
  // ==========================================================================
  function ordresEssai(etat, camp, alea, paisible) {
    var N = lieuDe(etat), v = etat.vo[camp], o = [];
    if (!v || etat.fi) return o;
    if (v.st === 1) { if (alea(8) === 0) o.push([O_ARRETER]); return o; }
    if (v.st !== 0) return o;
    if (!v.eq) o.push([O_EQUIPER, 1 + alea(10), alea(8)]);
    if (v.ac) return o;
    var W = N.W, n = N.n, moi = gDe(N, v.e, Math.floor(v.x), Math.floor(v.y));
    var cible = -1, action = null;
    var X = N.extraction, gx = caseLibrePres(N, X.e, (X.x0 + X.x1) / 2, (X.y0 + X.y1) / 2);
    if (paisible) {
      cible = caseLibrePres(N, X.e, X.x0 + alea(X.x1 - X.x0) + 0.5, X.y0 + alea(X.y1 - X.y0) + 0.5);
      if (alea(9) === 0) o.push([O_MARQUER, Math.round(v.x * 1000), Math.round(v.y * 1000), v.e, alea(3)]);
    } else {
      var plein = v.pl >= capaciteSac(v.rg) - 1 || v.po >= 0;
      var reste = false, mi = -1, md = 1e9, ch = champ(N, moi, 1), i;
      for (i = 0; i < etat.ot.length; i++) {
        if (etat.os[i] !== 0) continue;
        var k = N.emps[etat.oe[i]];
        if (k.acces < 0 || ch[k.acces] < 0) continue;
        var taille = tailleObjet(etat, i);
        if (taille >= 9 ? v.po >= 0 : v.pl + taille > capaciteSac(v.rg)) continue;
        reste = true;
        if (ch[k.acces] < md) { md = ch[k.acces]; mi = i; }
      }
      var partir = etat.al === 2 || !reste || etat.t > 3000;
      if (partir || plein || (v.pl >= 3 && etat.t > 2400)) {
        cible = gx;
        if (dansExtraction(N, v)) {
          if (v.pl || v.po >= 0) action = [O_AGIR, AC_VIDER, 0];
          else if (partir) action = [O_AGIR, AC_SORTIR, 0];
        }
      } else {
        var kk = N.emps[etat.oe[mi]];
        cible = kk.acces;
        if (moi === cible) {
          if (kk.cont >= 0 && !etat.ct[kk.cont]) {
            var ge = N.conts[kk.cont].ge;
            action = [O_AGIR, ge === 'tiroir' ? AC_FOUILLER : ge === 'vitrine' ? (alea(3) === 0 && N.meubles[N.conts[kk.cont].m].T.role !== 'rare' ? AC_FORCER : AC_DECOUPER) : AC_PERCER, kk.cont];
          } else action = [O_AGIR, AC_PRENDRE, mi];
        }
      }
    }
    if (action) { o.push(action); return o; }
    if (cible < 0 || cible === moi) return o;
    var chc = champ(N, cible, 1), d0 = chc[moi];
    if (d0 <= 0) return o;
    for (var d = 0; d < 4; d++) {
      var g2 = passage(N, moi, d, 1);
      if (g2 < 0 || chc[g2] < 0 || chc[g2] >= d0) continue;
      var cy = ((moi % n) / W) | 0, cx = (moi % n) - cy * W, code = areteCode(N, v.e, cx, cy, d);
      if (code === A_PORTE || code === A_FEN) {
        var p = aretePorte(N, v.e, cx, cy, d);
        if (!(etat.po[p] & 1)) { o.push((etat.po[p] & 2) ? [O_AGIR, AC_CROCHETER, p] : [O_PORTE, p]); return o; }
      }
      var c2 = g2 % n, y2 = (c2 / W) | 0, x2 = c2 - y2 * W;
      o.push([O_BOUGER, Math.round((x2 + 0.5) * 1000), Math.round((y2 + 0.5) * 1000), (g2 / n) | 0,
        Math.round(F.atan2(y2 + 0.5 - v.y, x2 + 0.5 - v.x) * 1000), alea(5) === 0 ? 1 : 0]);
      return o;
    }
    return o;
  }

  // ==========================================================================
  // CONTRAT jel-sim (docs/cadrage-temps-reel.md, sections 5, 16 et 17)
  // Jeu coopératif : quatre camps dans la même équipe. Une place sans joueur reste vide (placesVides) :
  // le « robot » d'un camp ne joue pas, son voleur est absent.
  // ==========================================================================
  var CONTRAT = {
    camps: 4,
    periodeBot: 20,
    reglages: { tickMs: 50, delaiEntree: 1 },
    flottants: true,
    modes: { coop: { equipes: [0, 0, 0, 0], robots: [] } },
    cartes: LIEUX.filter(function (l) { return !!PLANS[l]; }),
    depart: depart,
    valide: valide,
    ordre: ordre,
    pas: pas,
    bot: function () { return []; },
    fin: fin,
    essais: {
      cooperatif: true, placesVides: true, parties: 2, ticksFin: 6000,
      ordres: ordresEssai,
      variete: function (etat) { return [etat.lieu, etat.ot, etat.oe, etat.ga.map(function (g) { return [Math.round(g.x), Math.round(g.y)]; })]; },
    },
  };
