
  // ==========================================================================
  // PLANS DES LIEUX
  // Une pièce : [id, type, x, y, largeur, hauteur, options]. Deux rectangles de même id : une pièce en L.
  //   options : clos ('haie', 'mur', 'grille', 'muret' : clôture d'un enclos de dehors), dans (pièce de dehors qui fait
  //   partie de cet enclos), l (lampes : 0 éteintes, 1 veilleuse, 2 allumées), fen (fenêtres), nu (sans meubles), rec (recette en plus).
  // Un lien : [pièce, pièce, genre, options] ; genres : porte, verrou, vitree, alarme, badge, blindee, grille, double,
  //   portail, ouverte (une case), large (presque tout le mur), tout (tout le mur). options : pos, seg, n, verrou, ouverte.
  // Une fenêtre : [pièce, côté, rang le long du mur, 'fixe' | 'verrou' | 'entrouverte' | 'ouverte'].
  // Un meuble : [meuble, case x, case y, côté (N, E, S, O : dos au mur ; n, e, s, o : au milieu, tourné vers), options].
  // Un escalier : [étage du bas, x, y, largeur, hauteur, sens de la montée (0 nord, 1 est, 2 sud, 3 ouest)].
  // ==========================================================================

  // --- La Maison : pavillon de banlieue, la famille dort à l'étage ------------------------------
  PLANS.maison = {
    id: 'maison', W: 46, H: 40, sol: 1, facade: 'crepi', toit: 'tuile', volets: [0.25, 0.4, 0.34],
    etages: [
      { // sous-sol
        pieces: [
          ['cave', 'cave', 14, 16, 12, 8],
          ['cave_vin', 'cave_vin', 14, 10, 6, 6],
          ['atelier', 'atelier', 20, 10, 6, 6],
          ['chaufferie', 'local_tech', 26, 10, 6, 5],
          ['salle_jeux', 'salle_jeux', 26, 15, 6, 9],
        ],
        liens: [['cave', 'cave_vin', 'porte'], ['cave', 'atelier', 'porte'], ['atelier', 'chaufferie', 'porte'], ['cave', 'salle_jeux', 'porte']],
        meubles: [['tableau_electrique', 28, 10, 'N']],
      },
      { // rez-de-chaussée et jardin
        pieces: [
          ['rue', 'rue', 0, 35, 46, 5],
          ['trottoir', 'trottoir', 0, 33, 46, 2],
          ['jardin', 'jardin', 2, 2, 42, 31, { clos: 'haie' }],
          ['allee', 'allee', 8, 24, 6, 9, { dans: 'jardin' }],
          ['chemin', 'allee', 21, 24, 3, 9, { dans: 'jardin' }],
          ['terrasse', 'terrasse', 16, 6, 12, 4, { dans: 'jardin' }],
          ['cabanon', 'cabanon', 38, 3, 5, 4],
          ['garage', 'garage', 8, 14, 6, 10],
          ['cuisine', 'cuisine', 14, 10, 6, 6],
          ['salle_manger', 'salle_manger', 20, 10, 6, 6],
          ['salon', 'salon', 26, 10, 6, 8],
          ['wc', 'wc', 14, 16, 2, 2],
          ['degagement', 'couloir', 16, 16, 4, 2],
          ['buanderie', 'buanderie', 14, 18, 4, 6], ['buanderie', 'buanderie', 18, 23, 2, 1],
          ['entree', 'entree', 20, 16, 6, 8],
          ['bureau', 'bureau', 26, 18, 6, 6],
        ],
        liens: [
          ['allee', 'trottoir', 'large'], ['chemin', 'trottoir', 'grille'],
          ['entree', 'chemin', 'alarme'], ['garage', 'allee', 'double', { genre: 'verrou' }], ['garage', 'buanderie', 'porte'],
          ['cuisine', 'terrasse', 'verrou'], ['salle_manger', 'terrasse', 'vitree', { verrou: 1 }], ['cabanon', 'jardin', 'porte'],
          ['entree', 'salle_manger', 'double'], ['entree', 'salon', 'porte'], ['entree', 'bureau', 'porte'], ['entree', 'degagement', 'ouverte'],
          ['degagement', 'wc', 'porte'], ['degagement', 'cuisine', 'porte'], ['degagement', 'buanderie', 'porte'],
          ['cuisine', 'salle_manger', 'large'], ['salle_manger', 'salon', 'large'],
        ],
        fenetres: [['cuisine', 'O', 1, 'entrouverte'], ['salon', 'E', 3, 'verrou'], ['bureau', 'S', 2, 'verrou']],
        meubles: [['camionnette', 29, 36, 'e'], ['clavier_alarme', 20, 22, 'O'], ['voiture', 36, 37, 'e'], ['voiture', 6, 36, 'o'], ['boite_lettres', 20, 32, 'S']],
      },
      { // étage
        pieces: [
          ['palier', 'palier', 20, 14, 4, 10], ['palier', 'palier', 24, 14, 2, 3], ['palier', 'palier', 24, 22, 2, 2],
          ['bibli', 'bibliotheque', 20, 10, 6, 4],
          ['chambre_parents', 'chambre', 26, 10, 6, 8],
          ['dressing', 'dressing', 26, 18, 3, 6],
          ['sdb_parents', 'sdb', 29, 18, 3, 6],
          ['chambre_lea', 'chambre_enfant', 14, 10, 6, 6],
          ['sdb', 'sdb', 14, 16, 6, 2],
          ['chambre_amis', 'chambre_amis', 14, 18, 6, 6],
          ['balcon', 'balcon', 32, 12, 2, 4],
        ],
        liens: [
          ['palier', 'bibli', 'porte'], ['palier', 'chambre_parents', 'porte'], ['palier', 'chambre_lea', 'porte'], ['palier', 'sdb', 'porte'],
          ['palier', 'chambre_amis', 'porte'], ['chambre_parents', 'dressing', 'porte'], ['chambre_parents', 'sdb_parents', 'porte'],
          ['chambre_parents', 'balcon', 'vitree', { verrou: 1 }],
        ],
        meubles: [['coffre_fort', 26, 23, 'S', { rare: 1 }]],
      },
    ],
    escaliers: [[0, 18, 18, 2, 5, 0], [1, 24, 17, 2, 5, 0]],
    extraction: [1, 25, 35, 4, 4],
    depart: [[27, 36], [27, 37], [26, 36], [26, 37]],
    grappins: [[1, 34, 13, 2, 33, 13]],
    habitants: [['chambre_parents', ['palier', 'sdb'], 1], ['chambre_lea', ['palier', 'entree', 'cuisine'], 1], ['chambre_amis', ['palier', 'sdb'], 2]],
    chien: 'salon',
    rondes: [[[1, 4, 34], 'allee', [1, 10, 12], 'terrasse', [1, 36, 12], [1, 40, 30], [1, 40, 34]]],
  };
