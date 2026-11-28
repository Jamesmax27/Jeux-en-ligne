
  // --- La Galerie des Joailliers : un passage couvert, trois boutiques, les ateliers, la salle forte au sous-sol ---
  PLANS.bijouterie = {
    id: 'bijouterie', W: 56, H: 44, sol: 1, facade: 'brique', toit: 'gravier',
    etages: [
      { // sous-sol
        pieces: [
          ['cave_passage', 'couloir', 22, 10, 12, 24, { l: 1 }],
          ['salle_forte', 'salle_forte', 10, 22, 12, 12],
          ['reserve_cave', 'reserve', 34, 22, 12, 12],
          ['local_tech', 'local_tech', 34, 10, 6, 6],
          ['cave_horloger', 'cave', 10, 10, 12, 10],
        ],
        liens: [['cave_passage', 'salle_forte', 'blindee'], ['cave_passage', 'reserve_cave', 'porte'], ['cave_passage', 'local_tech', 'verrou'], ['cave_passage', 'cave_horloger', 'porte']],
        meubles: [['tableau_electrique', 36, 10, 'N'], ['boitier_laser', 39, 12, 'E'], ['socle_rare', 15, 27, 's']],
      },
      { // rez-de-chaussée : le passage et ses boutiques
        pieces: [
          ['rue', 'rue', 0, 38, 56, 6],
          ['trottoir', 'trottoir', 0, 36, 56, 2],
          ['cour', 'cour', 8, 2, 40, 6, { clos: 'mur' }],
          ['ruelle', 'cour', 48, 2, 6, 34, { dans: 'cour' }],
          ['passage', 'passage', 24, 8, 8, 28],
          ['bijouterie', 'boutique_bijoux', 8, 20, 16, 16],
          ['horloger', 'horloger', 8, 8, 16, 12],
          ['antiquaire', 'antiquaire', 32, 18, 16, 18],
          ['atelier', 'atelier_joaillier', 32, 8, 16, 10],
          ['arriere_boutique', 'arriere_boutique', 2, 20, 6, 16],
        ],
        liens: [
          ['passage', 'trottoir', 'portail', { verrou: 1 }], ['passage', 'cour', 'verrou'], ['ruelle', 'trottoir', 'grille'],
          ['passage', 'bijouterie', 'vitree', { verrou: 1 }], ['passage', 'horloger', 'vitree', { verrou: 1 }], ['passage', 'antiquaire', 'vitree', { verrou: 1 }], ['passage', 'atelier', 'verrou'],
          ['bijouterie', 'arriere_boutique', 'verrou'], ['bijouterie', 'horloger', 'porte'], ['antiquaire', 'atelier', 'porte'], ['antiquaire', 'ruelle', 'verrou'],
        ],
        fenetres: [['bijouterie', 'S', 4, 'fixe'], ['bijouterie', 'S', 10, 'fixe'], ['antiquaire', 'S', 5, 'fixe'], ['antiquaire', 'S', 11, 'fixe'], ['horloger', 'N', 5, 'entrouverte'], ['atelier', 'N', 8, 'verrou'], ['arriere_boutique', 'O', 8, 'verrou']],
        meubles: [['camionnette', 5, 39, 'e'], ['voiture', 30, 40, 'e'], ['voiture', 44, 40, 'o'], ['boitier_camera', 2, 22, 'O'], ['boitier_vitrine', 2, 26, 'O']],
      },
      { // étage : bureau du joaillier, loge du gardien, réserves
        pieces: [
          ['galerie_haute', 'couloir', 24, 8, 8, 28, { l: 1 }],
          ['bureau_joaillier', 'bureau_direction', 8, 20, 16, 8],
          ['appartement', 'salon', 8, 28, 16, 8],
          ['loge', 'chambre', 8, 8, 8, 12],
          ['cuisine', 'cuisine', 16, 8, 8, 12],
          ['archives', 'archives', 32, 8, 16, 14],
          ['reserve_haute', 'reserve', 32, 22, 16, 14],
          ['balcon', 'balcon', 24, 6, 8, 2],
        ],
        liens: [
          ['galerie_haute', 'bureau_joaillier', 'verrou'], ['galerie_haute', 'appartement', 'porte'], ['galerie_haute', 'cuisine', 'porte'], ['cuisine', 'loge', 'porte'],
          ['galerie_haute', 'archives', 'porte'], ['galerie_haute', 'reserve_haute', 'verrou'], ['bureau_joaillier', 'appartement', 'porte'], ['galerie_haute', 'balcon', 'vitree', { verrou: 1 }],
        ],
        meubles: [['bureau_direction', 12, 20, 'N', { code: 1 }], ['classeur', 9, 27, 'S', { code: 1 }], ['classeur', 33, 8, 'N', { code: 1 }], ['coffre_fort', 20, 27, 'S']],
      },
    ],
    escaliers: [[0, 24, 10, 2, 5, 0], [1, 30, 28, 2, 5, 0]],
    extraction: [1, 1, 38, 4, 4],
    depart: [[2, 39], [2, 40], [3, 39], [3, 40]],
    grappins: [[1, 28, 5, 2, 28, 7]],
    habitants: [['loge', ['cuisine', 'galerie_haute'], 1]],
    cameras: [['passage', 'NE', 36, 1], ['passage', 'SO', 36, 2], ['bijouterie', 'NO', 44, 1], ['salle_forte', 'NE', 44, 2], ['antiquaire', 'SE', 40, 3], ['horloger', 'SO', 40, 3]],
    lasers: [
      [1, 8, 27.5, 24, 27.5, 1.3, 1, 0, 1], [1, 15.5, 20, 15.5, 36, 0.45, 2, 0, 2],
      [0, 12.2, 24.5, 19.8, 24.5, 1.3, 0, 0, 1], [0, 12.2, 31.5, 19.8, 31.5, 0.45, 1, 0, 1], [0, 12.2, 24.5, 12.2, 31.5, 0.45, 2, 0, 2], [0, 19.8, 24.5, 19.8, 31.5, 1.3, 0, 0, 3],
    ],
    rondes: [
      ['passage', [1, 27, 10], 'antiquaire', [1, 27, 33], 'horloger'],
      ['galerie_haute', 'archives', [2, 27, 33], 'appartement'],
      ['cave_passage', 'reserve_cave', 'cave_horloger'],
    ],
  };
