
  // --- Le Yacht « Belle Étoile » : on arrive en canot par la poupe ; trois ponts, des coursives étroites, l'équipage veille ---
  PLANS.yacht = {
    id: 'yacht', W: 30, H: 72, sol: 1, facade: 'coque', toit: 'gravier', alentours: 'mer',
    etages: [
      { // pont inférieur : cabines, machines, cale
        pieces: [
          ['coursive', 'coursive', 14, 14, 2, 36],
          ['cabine_1', 'cabine', 10, 14, 4, 6], ['cabine_2', 'cabine', 10, 20, 4, 6], ['cabine_3', 'cabine', 10, 26, 4, 6], ['cabine_equipage', 'cabine', 10, 32, 4, 6],
          ['cabine_4', 'cabine', 16, 14, 4, 6], ['cabine_5', 'cabine', 16, 20, 4, 6], ['cabine_6', 'cabine', 16, 26, 4, 6], ['buanderie', 'buanderie', 16, 32, 4, 6],
          ['salle_machines', 'salle_machines', 10, 38, 10, 12, { rec0: [['Z', 'moteur', 2], ['M', 'etabli', 1], ['M', 'etagere_metal', 2], ['C', 'tonneau', 2]] }],
          ['cale', 'cale', 10, 50, 10, 8],
        ],
        liens: [
          ['coursive', 'cabine_1', 'porte'], ['coursive', 'cabine_2', 'porte'], ['coursive', 'cabine_3', 'verrou'], ['coursive', 'cabine_equipage', 'porte'],
          ['coursive', 'cabine_4', 'porte'], ['coursive', 'cabine_5', 'verrou'], ['coursive', 'cabine_6', 'porte'], ['coursive', 'buanderie', 'porte'],
          ['coursive', 'salle_machines', 'porte'], ['salle_machines', 'cale', 'verrou'],
        ],
        meubles: [['tableau_electrique', 10, 40, 'O'], ['boitier_camera', 19, 42, 'E']],
      },
      { // pont principal
        pieces: [
          ['mer', 'mer', 0, 0, 30, 72],
          ['pont_avant', 'pont', 10, 8, 10, 10, { rec: [['Z', 'coffre_marin', 1], ['Z', 'transat', 2]] }],
          ['passavant_ouest', 'pont', 9, 18, 2, 32, { nu: 1 }],
          ['passavant_est', 'pont', 19, 18, 2, 32, { nu: 1 }],
          ['cuisine_bord', 'cuisine_bord', 11, 18, 8, 6],
          ['salle_manger', 'salle_manger_yacht', 11, 24, 8, 12],
          ['salon', 'salon_yacht', 11, 36, 8, 14],
          ['pont_arriere', 'pont', 9, 50, 12, 12, { rec0: [['Z', 'jacuzzi', 1], ['Z', 'transat', 3], ['M', 'bar', 1], ['C', 'bac_fleurs', 2]] }],
          ['plateforme', 'pont', 12, 62, 6, 6, { nu: 1 }],
        ],
        liens: [
          ['pont_avant', 'passavant_ouest', 'tout'], ['pont_avant', 'passavant_est', 'tout'], ['passavant_ouest', 'pont_arriere', 'tout'], ['passavant_est', 'pont_arriere', 'tout'], ['pont_arriere', 'plateforme', 'ouverte', { n: 2, pos: 2 }],
          ['pont_avant', 'cuisine_bord', 'verrou'], ['passavant_ouest', 'cuisine_bord', 'porte'], ['cuisine_bord', 'salle_manger', 'porte'], ['salle_manger', 'salon', 'double'],
          ['salon', 'pont_arriere', 'vitree', { verrou: 1 }], ['passavant_est', 'salon', 'verrou'], ['passavant_ouest', 'salle_manger', 'verrou'],
        ],
        fenetres: [['salon', 'O', 4, 'fixe'], ['salon', 'O', 10, 'fixe'], ['salon', 'E', 3, 'fixe'], ['salle_manger', 'E', 4, 'fixe'], ['salle_manger', 'E', 9, 'fixe'], ['salle_manger', 'O', 3, 'fixe'], ['cuisine_bord', 'E', 2, 'entrouverte']],
        meubles: [['canot', 14, 63, 's']],
      },
      { // pont supérieur : passerelle, suite du propriétaire, solarium
        pieces: [
          ['passerelle', 'passerelle', 11, 14, 8, 8],
          ['suite', 'suite_yacht', 11, 22, 8, 14],
          ['solarium', 'pont', 9, 36, 12, 14, { rec0: [['Z', 'transat', 4], ['Z', 'table_jardin', 1], ['C', 'bac_fleurs', 2], ['M', 'bar', 1]] }],
          ['coursive_haute_o', 'pont', 9, 14, 2, 22, { nu: 1 }],
          ['coursive_haute_e', 'pont', 19, 14, 2, 22, { nu: 1 }],
        ],
        liens: [
          ['solarium', 'coursive_haute_o', 'tout'], ['solarium', 'coursive_haute_e', 'tout'], ['suite', 'solarium', 'vitree', { verrou: 1 }], ['passerelle', 'coursive_haute_o', 'porte'],
          ['passerelle', 'coursive_haute_e', 'verrou'], ['passerelle', 'suite', 'verrou'],
        ],
        fenetres: [['suite', 'O', 5, 'fixe'], ['suite', 'E', 5, 'fixe'], ['suite', 'E', 10, 'fixe'], ['passerelle', 'N', 2, 'fixe'], ['passerelle', 'N', 5, 'fixe']],
        meubles: [['coffre_fort', 11, 24, 'O', { rare: 1 }]],
      },
    ],
    escaliers: [[0, 14, 20, 1, 5, 0], [0, 15, 51, 1, 5, 2], [1, 17, 40, 1, 5, 0]],
    extraction: [1, 12, 62, 6, 3],
    depart: [[13, 63], [14, 63], [15, 63], [16, 63]],
    grappins: [[1, 20, 52, 2, 20, 48]],
    habitants: [['suite', ['solarium'], 1], ['cabine_1', ['coursive'], 1], ['cabine_4', ['coursive', 'salle_machines'], 2], ['cabine_6', ['coursive'], 3]],
    cameras: [['salon', 'NE', 40, 1], ['pont_arriere', 'NO', 44, 2], ['coursive', 'NO', 20, 2], ['passerelle', 'SE', 40, 3], ['salle_manger', 'SO', 40, 3]],
    lasers: [[2, 11, 28.5, 19, 28.5, 1.3, 1, 0, 2], [0, 14, 44.5, 16, 44.5, 0.45, 1, 0, 3]],
    postes: [[[2, 15, 18], 270, 2]],
    rondes: [
      [[1, 9, 46], [1, 9, 30], 'pont_avant', [1, 20, 30], [1, 20, 46]],
      ['salon', 'salle_manger', 'cuisine_bord', [1, 15, 27]],
      ['coursive', 'salle_machines', [0, 14, 16]],
      ['solarium', [2, 9, 20], [2, 20, 20]],
      [[1, 15, 52], 'salon', [1, 20, 40], [1, 9, 44]],
    ],
  };
