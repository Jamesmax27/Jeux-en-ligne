
  // --- Réglages (cahier des charges, section 13) ------------------------------
  // Toutes les valeurs d'équilibrage sont ici. Distances en U (256 = 1 m), durées en ticks (20 = 1 s).
  var C = {
    vitesse: 70,              // pas d'un combattant par tick (5,47 m/s)
    porteeMin: 512,           // portée du lancer : 2 m…
    porteeMax: 2560,          // … à 10 m (× échelle de l'île)
    vol: 20,                  // vol d'une bombe : 1 s
    volGrosse: 28,            // grosse bombe : 1,4 s
    volEruption: 30,          // bombe du volcan : 1,5 s
    cratere: 461,             // rayon du cratère : 1,8 m
    cratereGros: 691,         // grosse bombe : 2,7 m
    souffle: 1024,            // rayon du souffle : 4 m
    souffleGros: 1280,        // grosse bombe : 5 m
    recul: 115,               // recul au bord du cratère : 9 m/s, nul au bord du souffle…
    reculTicks: 7,            // … amorti en 0,35 s (commandes coupées pendant ce temps)
    ramasse: 230,             // ramassage à moins de 0,9 m
    delaiRamasse: 8,          // 0,4 s après un lancer avant de ramasser de nouveau
    apparition: 24,           // une bombe sort d'une fumerolle toutes les 1,2 s (à 4 combattants)…
    auSol: 5,                 // … tant qu'il y en a moins de 5 au sol (à 4 combattants)
    loinCombattant: 512,      // une bombe apparaît à 2 m au moins de tout combattant…
    loinBord: 256,            // … et à 1 m au moins d'un bord
    essaisPlace: 12,          // tirages au plus pour trouver une place
    grosse: 5,                // avec les grosses bombes : 1 bombe sur 5
    eruptionAnnonce: 100,     // annonce 5 s avant l'éruption
    eruptionDebut: 900,       // éruption à 45 s
    eruptionPasDebut: 50,     // une bombe du volcan toutes les 2,5 s…
    eruptionPasFin: 12,       // … jusqu'à une toutes les 0,6 s…
    eruptionMontee: 2400,     // … à 120 s
    eruptionPres: 768,        // une fois sur deux, à moins de 3 m d'un combattant debout
    effondrement: 2400,       // effondrement à 120 s…
    effondrementAnnonce: 100, // … annoncé 5 s avant…
    effondrementVitesse: 128, // … chaque bord recule de 0,5 m par seconde (× échelle de l'île)
    decompte: 60,             // compte à rebours : 3 s
    entreManches: 120,        // classement entre deux manches : 6 s
    manches: 5,               // manches d'un match en ligne
    maree: { debut: 300, periode: 400, annonce: 60, duree: 100, montee: 10, recul: 512 },
    dalles: { nombre: 10, rayon: 282, delai: 30 },
    gruyere: 12,              // cratères déjà creusés au départ sur la carte « Gruyère »
    eliminationDelai: 60,     // une chute compte pour le dernier lanceur qui a touché, 3 s au plus avant
    // Taille de l'île selon le nombre de combattants : × √(max(4, n) / 4), × 1024
    echelle: [1024, 1024, 1024, 1024, 1024, 1145, 1254, 1355, 1448]
  };

  // Cartes (rayons à 4 combattants). 0 : Caldeira, 1 : Crête, 2 : Double anneau.
  var NOMS_CARTES = ['caldeira', 'crete', 'double'];
  var CARTES = [
    { ri: 1280, ro: 4096 },                                     // anneau de 5 à 16 m
    { ri: 2048, ro: 3840 },                                     // anneau étroit de 8 à 15 m
    { ri: 1024, ro: 2048, ri2: 3072, ro2: 4096, pont: 384 }     // 4 à 8 m et 12 à 16 m, ponts de 3 m
  ];

  // Robots (cahier, section 8). reaction : ticks avant de voir un marqueur ; oubli : 1 fois sur N
  // (0 : jamais) ; erreur : rayon de l'erreur de visée ; anticipe : part du déplacement de la cible
  // prise en compte (/1024) ; delai : ticks entre le ramassage et le lancer ; cible : 0 la plus
  // proche, 1 celle qui a le moins de sol pour fuir ; ecart : distance minimale de la cible (sa
  // propre bombe le souffle aussi) ; prudent : craint aussi d'être soufflé vers le vide.
  var ROBOTS = [
    { reaction: 12, oubli: 4, erreur: 768, anticipe: 0, delai: 30, cible: 0, ecart: 600, prudent: 0 },
    { reaction: 8, oubli: 10, erreur: 461, anticipe: 512, delai: 18, cible: 0, ecart: 1075, prudent: 1 },
    { reaction: 5, oubli: 0, erreur: 205, anticipe: 1024, delai: 8, cible: 1, ecart: 1100, prudent: 1 }
  ];

  // Parcours solo : 20 niveaux, une nouveauté tous les 2 niveaux (cahier, section 10).
  //   n : combattants (joueur compris) ; ca : carte ; ro : niveau de chaque robot ; eu : début de
  //   l'éruption en ticks (0 : aucune) ; gb : grosses bombes ; ma : marée ; da : dalles fissurées ;
  //   gr : cratères au départ (Gruyère) ; mou : robots ralentis (0 à 3, pour les premiers niveaux).
  var NIVEAUX = [
    { n: 2, ca: 0, ro: [1], eu: 0, mou: 3 },
    { n: 2, ca: 0, ro: [1], eu: 0, mou: 2 },
    { n: 3, ca: 0, ro: [1, 1], eu: 0, mou: 2 },
    { n: 4, ca: 0, ro: [1, 1, 1], eu: 0, mou: 2 },
    { n: 4, ca: 0, ro: [1, 1, 1], eu: 900, mou: 1 },
    { n: 5, ca: 0, ro: [1, 1, 1, 1], eu: 900, mou: 1 },
    { n: 5, ca: 1, ro: [1, 1, 2, 1], eu: 900, mou: 1 },
    { n: 6, ca: 1, ro: [1, 2, 1, 2, 1], eu: 900, mou: 1 },
    { n: 6, ca: 0, ro: [2, 1, 2, 1, 2], eu: 900, gb: 1, mou: 1 },
    { n: 6, ca: 0, ro: [2, 2, 2, 2, 2], eu: 900, gb: 1, mou: 1 },
    { n: 6, ca: 2, ro: [2, 2, 2, 2, 2], eu: 900, gb: 1, mou: 0 },
    { n: 7, ca: 2, ro: [2, 2, 2, 2, 2, 2], eu: 900, gb: 1, mou: 0 },
    { n: 7, ca: 0, ro: [2, 2, 2, 2, 2, 2], eu: 900, gb: 1, ma: 1, mou: 0 },
    { n: 7, ca: 1, ro: [2, 2, 2, 2, 2, 2], eu: 900, gb: 1, ma: 1, mou: 0 },
    { n: 8, ca: 0, ro: [2, 2, 3, 2, 2, 3, 2], eu: 900, gb: 1, da: 1, mou: 0 },
    { n: 8, ca: 2, ro: [2, 3, 2, 3, 2, 3, 2], eu: 900, gb: 1, da: 1, mou: 0 },
    { n: 8, ca: 0, ro: [3, 3, 2, 3, 3, 2, 3], eu: 900, gb: 1, gr: 1, mou: 0 },
    { n: 8, ca: 0, ro: [3, 3, 3, 3, 3, 3, 3], eu: 900, gb: 1, gr: 1, mou: 0 },
    { n: 8, ca: 2, ro: [3, 3, 3, 3, 3, 3, 3], eu: 600, gb: 1, ma: 1, da: 1, mou: 0 },
    { n: 8, ca: 0, ro: [3, 3, 3, 3, 3, 3, 3], eu: 600, gb: 1, ma: 1, da: 1, gr: 1, mou: 0 }
  ];

  // Configuration d'un niveau solo (le joueur a toujours la place 0).
  function configSolo(niveau) {
    var N = NIVEAUX[borne(niveau | 0, 1, NIVEAUX.length) - 1];
    return { so: borne(niveau | 0, 1, NIVEAUX.length), camps: N.n, ctl: [0].concat(N.ro) };
  }
