
  // --- La Villa des Hauts : grande villa moderne, piscine, galerie d'art privée, gardes dans le parc ---
  PLANS.villa = {
    id: 'villa', W: 64, H: 52, sol: 1, facade: 'coque', toit: 'gravier', alentours: 'campagne',
    etages: [
      { // sous-sol
        pieces: [
          ['cave', 'cave', 10, 24, 24, 14], ['cave', 'cave', 16, 20, 6, 4],
          ['cave_vin', 'cave_vin', 10, 10, 12, 10],
          ['salle_jeux', 'salle_jeux', 22, 10, 12, 14],
          ['local_tech', 'local_tech', 10, 20, 6, 4],
          ['salle_cinema', 'salle_jeux', 34, 10, 14, 14, { rec0: [['M', 'canape', 3], ['M', 'meuble_tv', 1], ['M', 'bar', 1], ['Z', 'fauteuil', 3], ['C', 'plante_haute', 2], ['T', 'cadre', 3]] }],
        ],
        liens: [['cave', 'cave_vin', 'verrou'], ['cave', 'salle_jeux', 'porte'], ['cave', 'local_tech', 'verrou'], ['salle_jeux', 'salle_cinema', 'double'], ['cave_vin', 'salle_jeux', 'porte']],
        meubles: [['tableau_electrique', 11, 20, 'N'], ['boitier_laser', 14, 20, 'N'], ['coffre_fort', 10, 14, 'O']],
      },
      { // rez-de-chaussée, parc, piscine
        pieces: [
          ['rue', 'rue', 0, 48, 64, 4],
          ['parc', 'jardin', 2, 2, 60, 46, { clos: 'mur' }],
          ['allee', 'allee', 4, 38, 20, 10, { dans: 'parc' }],
          ['terrasse', 'terrasse', 34, 24, 24, 20, { dans: 'parc', rec: [['Z', 'transat', 4], ['Z', 'table_jardin', 2], ['Z', 'parasol', 2], ['C', 'bac_fleurs', 3]] }],
          ['piscine', 'piscine', 40, 30, 12, 9, { dans: 'parc' }],
          ['salle_manger', 'salle_manger', 10, 10, 16, 10],
          ['grand_salon', 'grand_salon', 26, 10, 22, 14],
          ['cuisine', 'cuisine_pro', 10, 20, 8, 10],
          ['galerie', 'galerie_privee', 18, 20, 16, 10],
          ['garage', 'garage', 10, 30, 8, 8, { rec: [['Z', 'voiture', 1]] }],
          ['entree', 'entree', 18, 30, 8, 8],
          ['bureau', 'bureau', 26, 30, 8, 8],
          ['veranda', 'veranda', 34, 24, 8, 6],
        ],
        liens: [
          ['allee', 'rue', 'portail', { verrou: 1, pos: 8 }], ['entree', 'allee', 'alarme'], ['garage', 'allee', 'double', { genre: 'verrou' }],
          ['veranda', 'terrasse', 'vitree', { verrou: 1 }], ['cuisine', 'parc', 'verrou'], ['grand_salon', 'veranda', 'large'], ['grand_salon', 'terrasse', 'vitree', { verrou: 1 }],
          ['entree', 'galerie', 'double'], ['entree', 'bureau', 'verrou'], ['entree', 'garage', 'porte'], ['galerie', 'grand_salon', 'double'], ['galerie', 'salle_manger', 'porte'],
          ['galerie', 'cuisine', 'porte'], ['salle_manger', 'grand_salon', 'large'], ['salle_manger', 'cuisine', 'porte'],
        ],
        fenetres: [['salle_manger', 'O', 4, 'entrouverte'], ['bureau', 'E', 4, 'verrou'], ['salle_manger', 'N', 6, 'fixe'], ['salle_manger', 'N', 12, 'fixe'], ['grand_salon', 'N', 5, 'fixe'], ['grand_salon', 'N', 11, 'fixe'], ['grand_salon', 'N', 17, 'fixe'], ['grand_salon', 'E', 6, 'fixe']],
        meubles: [['camionnette', 34, 49, 'e'], ['socle_rare', 25, 24, 's'], ['clavier_alarme', 25, 36, 'E'], ['boitier_camera', 26, 36, 'O'], ['statue_jardin', 28, 42, 's'], ['fontaine', 12, 42, 's']],
      },
      { // étage
        pieces: [
          ['palier', 'palier', 18, 20, 8, 18], ['palier', 'palier', 10, 18, 16, 2],
          ['suite', 'suite', 26, 10, 22, 14],
          ['chambre_1', 'chambre_amis', 10, 10, 8, 8],
          ['chambre_2', 'chambre_amis', 18, 10, 8, 8],
          ['sdb', 'sdb', 10, 20, 8, 6],
          ['salle_sport', 'salle_sport', 10, 26, 8, 12],
          ['bibliotheque', 'bibliotheque', 26, 24, 8, 14],
          ['balcon', 'balcon', 34, 24, 14, 2],
        ],
        liens: [
          ['palier', 'suite', 'verrou'], ['palier', 'chambre_1', 'porte'], ['palier', 'chambre_2', 'porte'], ['palier', 'sdb', 'porte'], ['palier', 'salle_sport', 'porte'],
          ['palier', 'bibliotheque', 'double'], ['suite', 'balcon', 'vitree', { verrou: 1 }], ['suite', 'bibliotheque', 'porte'], ['chambre_1', 'chambre_2', 'porte'],
        ],
        meubles: [['coffre_fort', 47, 12, 'E'], ['bureau', 27, 37, 'S']],
      },
    ],
    escaliers: [[0, 22, 30, 2, 5, 0], [1, 18, 31, 2, 5, 0]],
    extraction: [1, 29, 48, 4, 4],
    depart: [[30, 49], [30, 50], [31, 49], [31, 50]],
    grappins: [[1, 44, 27, 2, 44, 25]],
    habitants: [['suite', ['palier', 'bibliotheque'], 1], ['chambre_1', ['palier', 'sdb'], 2], ['chambre_2', ['palier', 'entree', 'cuisine'], 3]],
    chien: 'entree',
    cameras: [['allee', 'NO', 40, 1], ['terrasse', 'NE', 44, 1], ['galerie', 'NE', 44, 1], ['entree', 'SE', 36, 2], ['grand_salon', [34, 23], 40, 3], ['palier', 'NO', 36, 3]],
    lasers: [
      [1, 23.2, 22.5, 27.8, 22.5, 1.3, 0, 0, 1], [1, 23.2, 26.5, 27.8, 26.5, 0.45, 1, 0, 1], [1, 23.2, 22.5, 23.2, 26.5, 0.45, 2, 0, 2], [1, 27.8, 22.5, 27.8, 26.5, 1.3, 0, 0, 2],
      [1, 18, 28.5, 34, 28.5, 1.3, 1, 0, 3],
    ],
    rondes: [
      ['allee', [1, 6, 20], [1, 20, 5], [1, 52, 8], 'terrasse', [1, 50, 45]],
      ['entree', 'galerie', 'grand_salon', 'salle_manger', 'cuisine'],
      ['terrasse', [1, 56, 30], [1, 40, 45], 'allee'],
      ['palier', 'bibliotheque', 'salle_sport'],
    ],
  };
