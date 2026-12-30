// ==========================================================================
// Free Micro Games — réglages du profil joueur (fidélisation)
//
// FICHIER UNIQUE DE CONFIGURATION : toutes les valeurs réglables du profil
// (expérience, niveaux, déblocages, badges, jours consécutifs, multijoueur,
// anti-robots, classement, pseudos, conservation) sont ici, et seulement ici.
// On peut les changer sans toucher au reste du code. Référence :
// docs/cadrage-fidelisation.md.
//
// Lu par :
//   - le navigateur (public/profil.js, profil-pastille.js, profil-page.js,
//     classement.js, amis.js, amis-page.js) : affichage, estimation du niveau
//     avant l'envoi, rythme des signaux de présence ;
//   - le serveur (functions/_profil.js, _amis.js, functions/api/profil*.js,
//     functions/api/classement.js, amis.js) : c'est lui qui calcule et qui décide ;
//   - le Worker multijoueur (multijoueur/src/profil.js, presence.js) : durée
//     minimale et minimum d'actions d'une manche, présence des amis ;
//   - les tests (scripts/tester-profil.mjs).
// Un changement de valeur vaut pour les prochains gains : rien n'est recalculé
// en arrière (l'expérience déjà gagnée reste acquise). Seuls la courbe des
// niveaux et les déblocages s'appliquent tout de suite à tous les profils
// (le niveau est recalculé d'après l'expérience à chaque envoi).
// ==========================================================================

// --- Expérience (XP) : temps de jeu ---------------------------------------
export const XP_PAR_MINUTE = 10;              // XP par minute de jeu (jeu affiché et visible dans le lanceur)
export const MINUTES_MAX_JOUR = Infinity;     // minutes de jeu qui rapportent de l'XP par jour (UTC) ; Infinity : aucune limite (décision du propriétaire du 30 décembre 2026 ; 60 avant)
export const TOLERANCE_TEMPS_S = 60;          // secondes acceptées en avance sur le temps réellement écoulé (horloges, envoi tardif), remboursées par les envois suivants
export const SECONDES_MAX_ENVOI = 3 * 3600;   // secondes de jeu au plus dans un seul envoi, et temps écoulé gardé en réserve au plus pour un envoi en retard

// --- Expérience : jeu terminé et étoiles -----------------------------------
export const BONUS_TERMINE = 100;             // XP de la première fois qu'un jeu est terminé (rejouer ne le redonne pas)
export const XP_PAR_ETOILE = 5;               // XP par étoile gagnée en plus du meilleur résultat déjà enregistré pour ce jeu
export const TERMINES_MAX_JOUR = 10;          // jeux terminés pour la première fois acceptés par jour (UTC) ; les suivants attendent le lendemain
export const DUREE_MIN_TERMINE_S = 60;        // temps de jeu total minimal sur un jeu (secondes) avant d'accepter « terminé »
export const ETOILES_MAX_JEU = 1500;          // étoiles possibles au plus pour un jeu qui ne déclare pas "etoiles" dans game.json

// --- Niveaux ----------------------------------------------------------------
// XP totale pour atteindre les premiers niveaux : niveau 1 = 0, niveau 2 = 20…
// Les 5 premiers s'atteignent en une séance (environ 16 minutes de jeu).
export const NIVEAUX_PREMIERS = [0, 20, 50, 100, 160];
export const NIVEAU_HAUSSE = 30;              // au-delà, chaque niveau demande 30 XP de plus que le précédent (6e : +90, 7e : +120…)
export const NIVEAU_MAX = 100;                // niveau le plus haut

// --- Synchronisation avec la base ------------------------------------------
export const SYNC_MINUTES = 5;                // envoi toutes les 5 minutes de jeu (et aussi : fin de jeu, passage de niveau, fermeture de la page)
export const RAFRAICHIR_MINUTES = 30;         // relecture du profil (sans écriture) au plus toutes les 30 min sur une page sans rien à envoyer
export const APPAREILS_MAX = 10;              // appareils reliés à un même profil par le code de sauvegarde (le plus ancien est oublié au-delà)

// --- Sauvegardes des jeux d'un appareil à l'autre ---------------------------
// La sauvegarde de chaque jeu (save_<id>, bouton « Continuer ») est aussi
// gardée sur le serveur avec le profil (public/sauvegardes-nuage.js,
// docs/cadrage-fidelisation.md, section 14.13). Un seul appareil a joué depuis
// la dernière synchronisation : sa sauvegarde gagne ; les deux ont joué : la
// plus avancée (niveau, puis score, puis la plus récente).
export const SAUVEGARDES_HORS_NUAGE = ['terres-cubiques']; // jeux dont la sauvegarde reste sur l'appareil (gros mondes : export de fichier)
export const SAUVEGARDE_SERVEUR_MAX = 64000;  // caractères au plus pour une sauvegarde gardée sur le serveur (au-delà : seulement sur l'appareil)
export const SAUVEGARDES_PAR_ENVOI = 20;      // sauvegardes au plus dans un envoi (les autres partent au suivant)
export const SAUVEGARDES_TAILLE_ENVOI = 200000; // caractères de sauvegardes au plus dans un envoi
export const SAUVEGARDES_BEACON_MAX = 60000;  // envoi à la fermeture de la page (navigator.sendBeacon, 64 Ko au plus) : sauvegardes jointes seulement sous cette taille
export const ATTENTE_LANCEMENT_MS = 2000;     // au lancement d'un jeu (profil relié à 2 appareils au moins) : attente au plus de la sauvegarde du serveur

// --- Jours consécutifs (série) ---------------------------------------------
// Jour : celui de l'appareil du joueur (son fuseau horaire). Le serveur
// n'accepte qu'un jour à moins d'un jour de la date UTC (tous les fuseaux
// réels) et jamais un jour antérieur au dernier jour noté.
export const FUSEAU = 'appareil';             // 'appareil' (jour local du joueur) ; seule valeur prise en charge
export const JOURS_MANQUES_TOLERES = 1;       // jours sans visite tolérés entre deux visites sans casser la série (le jour manqué ne compte pas)
export const BONUS_SERIE_PAR_JOUR = 10;       // XP du retour quotidien : 10 × nombre de jours de la série…
export const BONUS_SERIE_MAX = 70;            // … plafonné à 70 XP (série de 7 jours ou plus)
export const PALIERS_SERIE = [3, 7, 14, 30];  // séries qui donnent un badge (serie-3, serie-7…)
export const BONUS_PALIER_SERIE = 50;         // XP en plus le jour où un palier de série est atteint

// --- Badges rares (en plus du badge de chaque jeu terminé) -----------------
export const PALIERS_TERMINES = [1, 5, 10, 25, 50, 100];   // jeux terminés : badges collection-1, collection-5…
export const PALIERS_ETOILES = [50, 200, 500, 1000];       // étoiles au total (meilleur résultat de chaque jeu) : etoiles-50…
export const PALIERS_NIVEAU = [10, 25, 50];                // niveaux : niveau-10…
// Le badge « etoiles-parfait » : toutes les étoiles d'un jeu.

// --- Multijoueur --------------------------------------------------------------
// Une manche en ligne terminée rapporte de l'XP ; le résultat est envoyé par le
// serveur multijoueur (jamais par le navigateur), une seule fois par manche et par joueur.
export const MULTI_XP_VICTOIRE_HUMAINS = 60;  // victoire dans une manche avec au moins un autre vrai joueur
export const MULTI_XP_VICTOIRE_ROBOTS = 20;   // victoire contre des robots seulement
export const MULTI_XP_PARTICIPATION = 5;      // manche jouée sans gagner
export const MULTI_XP_MAX_JOUR = 300;         // XP multijoueur au plus par jour (UTC), contre les parties vides relancées en boucle
export const MULTI_DUREE_MIN_S = 45;          // manche plus courte (secondes) : ignorée
export const MULTI_ACTIONS_MIN = 3;           // coups joués soi-même au moins dans la manche (pas ceux du robot à sa place) : sinon ignorée
export const MULTI_TICKET_MINUTES = 30;       // durée de validité du ticket d'entrée (Turnstile vérifié) qui relie la partie au profil
export const PALIERS_MULTI_VICTOIRES = [1, 3, 5, 10];      // victoires (toutes) : multi-victoires-1…
export const PALIERS_MULTI_HUMAINS = [1, 3, 5, 10];        // victoires contre de vrais joueurs : multi-humains-1…
export const PALIERS_MULTI_PARTIES = [1, 10, 50];          // manches jouées, gagnées ou non : multi-parties-1…
export const SERIE_MULTI_VICTOIRES = 3;                    // victoires d'affilée pour le badge multi-serie
// Le badge « multi-robot » : première victoire contre des robots.

// --- Code de sauvegarde et anti-robots ---------------------------------------
// « Adresse » = empreinte anonyme de l'adresse IP (jamais l'adresse elle-même).
export const CODE_MOTS = 4;                   // mots du code (tirés d'une liste de 2 048 : public/profil-mots.js)
export const CODE_ESSAIS_RATES_HEURE = 5;     // essais ratés de code par adresse et par heure avant un blocage
export const CODE_BLOCAGES_MINUTES = [60, 240, 1440, 10080]; // durée des blocages successifs : 1 h, 4 h, 24 h, puis 7 jours
export const CODE_BLOCAGE_OUBLI_JOURS = 7;    // sans nouvel échec pendant 7 jours, le blocage suivant redevient le premier
export const CODES_CREES_JOUR = 10;           // codes de sauvegarde créés au plus par adresse et par jour
export const PROFILS_CREES_JOUR = 60;         // profils créés au plus par adresse et par jour (une école partage souvent une adresse)
export const PSEUDOS_CHANGES_JOUR = 10;       // changements de pseudo au plus par adresse et par jour

// --- Classement ------------------------------------------------------------------
export const CLASSEMENT_PERIODES = ['semaine', 'mois'];    // périodes proposées ; la première est celle par défaut
// Classements au nombre de jeux à étoiles : terminés, et terminés avec toutes leurs étoiles (docs/cadrage-fidelisation.md, section 14.11).
export const CLASSEMENT_PERIMETRES_JEUX = ['termines', 'parfaits'];
export const CLASSEMENT_PERIODES_JEUX = ['semaine', 'mois', 'total'];    // leurs périodes ; la première est celle par défaut
export const CLASSEMENT_DEBUT_TOTAL = '2000-01-01';    // période « Au total » : date de départ, avant tout jeu terminé
export const CLASSEMENT_SEMAINE_DEBUT = 1;    // jour de remise à zéro de la semaine (UTC) : 1 = lundi
export const CLASSEMENT_TAILLE = 100;         // joueurs affichés (top 100)
export const CLASSEMENT_CACHE_S = 300;        // le top est recalculé au plus toutes les 5 minutes
export const CLASSEMENT_ETOILES = 'brut';     // classement « Étoiles » : étoiles gagnées sur la période ('brut'), pas un pourcentage
export const CLASSEMENT_NIVEAU_MIN = 2;       // niveau minimal pour apparaître dans un classement (écarte les profils créés par des robots)
// Classement des étoiles d'un jeu (page du jeu) : top CLASSEMENT_TAILLE, sans période.
export const CLASSEMENT_JEU_CACHE_S = 300;    // top d'un jeu, et position d'un joueur hors du top : recalculés au plus toutes les 5 minutes
export const CLASSEMENT_JEU_PAR_PAGE = 10;    // joueurs montrés par page (les pages se tournent sans nouvelle requête)

// --- Podiums : historique des 3 premiers du classement général -------------------
// À la fin de chaque semaine et de chaque mois, les 3 premiers du classement
// général (XP de la période) sont enregistrés pour toujours (table podiums) :
// historique sous le classement, trophées du profil, badges ci-dessous.
// Égalité de points : même place (deux 1ers, puis un 3e, comme le classement).
export const PODIUM_PLACES = 3;               // places gardées : 1er, 2e et 3e
export const PODIUM_LIGNES_MAX = 10;          // joueurs gardés au plus par période (s'il y a beaucoup d'égalités)
export const PALIERS_PODIUMS = [3, 10, 25];   // podiums au total (semaines et mois, toutes places) : badges podiums-3, podiums-10…
export const PALIERS_PODIUM_VICTOIRES = [3, 10]; // 1res places au total (semaines et mois) : badges podium-victoires-3…
// Badges de première fois : podium-semaine-1 (1er d'une semaine), -2, -3, et podium-mois-1, -2, -3.
export const HISTORIQUE_PAR_PAGE = 8;         // périodes montrées sous le classement, puis « Voir plus »
export const HISTORIQUE_CACHE_S = 3600;       // historique gardé 1 heure dans le cache de Cloudflare
export const COURONNE_CHAMPION = true;        // couronne or, argent ou bronze à côté du pseudo des 3 premiers de la période précédente, dans le classement général
// Podium réservé aux joueurs qui ont choisi un pseudo (décision du propriétaire du
// 12 décembre 2026, docs/cadrage-fidelisation.md, 14.15) : les semaines et les mois
// qui finissent ce jour-là ou après ne prennent que des joueurs avec un pseudo
// (« Joueur <nombre> » reste dans le top 100, sans médaille ni podium). Première
// période concernée : la semaine du 7 au 13 décembre 2026, puis le mois de décembre.
// Les médailles des classements en cours (or, argent, bronze) suivent la même règle.
export const PODIUM_AVEC_PSEUDO_DEPUIS = '2026-12-13';

// --- Pseudos ---------------------------------------------------------------------
export const PSEUDO_MIN = 3;                  // caractères au moins
export const PSEUDO_MAX = 16;                 // caractères au plus
export const PSEUDO_CHIFFRES_MAX = 4;         // chiffres d'affilée au plus (pas de numéro de téléphone)
export const SIGNALEMENTS_MAX = 3;            // signalements de joueurs différents avant que le pseudo redevienne « Joueur <nombre> »
export const SIGNALER_NIVEAU_MIN = 3;         // niveau minimal pour signaler un pseudo
export const NUMERO_MIN = 1000;               // nombre du pseudo par défaut (« Joueur 4821 ») : de…
export const NUMERO_MAX = 99999;              // … à

// --- Invitation au pseudo (public/invite-pseudo.js, docs/cadrage-fidelisation.md, 14.14) ---
// Bannière « Choisis ton pseudo » en haut de l'accueil, pour un joueur encore
// « Joueur <nombre> » qui revient : jamais obligatoire, une croix la cache.
export const INVITE_PSEUDO_JOURS = 3;         // jours de visite différents (pas forcément de suite) avant de la montrer
export const INVITE_PSEUDO_RAPPEL_JOURS = 3;  // croix : elle revient au bout de 3 jours (choix du propriétaire)

// --- Nouveautés (public/nouveautes.js, functions/_nouveautes.js, docs/cadrage-fidelisation.md, 14.15) ---
// Annonces écrites par le propriétaire dans la page privée /idees (onglet « Nouveautés »),
// montrées en bannière en haut de l'accueil. Elles arrivent avec l'état du profil (aucun
// appel en plus). Un seul encart à la fois : nouveauté, puis « Choisis ton pseudo »,
// puis « Installer l'appli ».
export const NOUVEAUTES_LANGUES = ['fr', 'en', 'es', 'pt', 'de']; // le français est obligatoire ; une langue vide montre l'anglais, sinon le français
export const NOUVEAUTE_TITRE_MAX = 60;        // titre de la bannière, en caractères
export const NOUVEAUTE_TEXTE_MAX = 160;       // phrase de la bannière
export const NOUVEAUTE_DETAILS_MAX = 1000;    // texte complet (« En savoir plus »), facultatif
export const NOUVEAUTES_CIBLES = ['tous', 'sans-pseudo', 'avec-pseudo']; // joueurs qui la voient
// Bouton de la bannière (liste fermée : jamais de lien vers un autre site).
// « pseudo » ouvre la fenêtre « Choisis ton pseudo » de l'accueil ; « code » ouvre le bloc
// du code de sauvegarde du profil ; « multijoueur » choisit la rubrique Multijoueur de
// l'accueil ; « proposer » mène au formulaire public de demandes.
export const NOUVEAUTES_ACTIONS = ['aucune', 'pseudo', 'classement', 'profil', 'amis', 'code', 'multijoueur', 'proposer'];
export const NOUVEAUTE_RAPPEL_MAX = 30;       // croix : la bannière revient au bout de N jours (0 : jamais), tant que la nouveauté est active et concerne le joueur
export const NOUVEAUTES_ENVOYEES_MAX = 5;     // nouveautés actives envoyées avec l'état du profil, au plus
export const NOUVEAUTES_AVANCE_MS = 86400000; // nouveautés envoyées un jour avant leur début : l'appareil les montre à l'heure exacte
export const NOUVEAUTES_CACHE_S = 60;         // liste relue dans la base au plus une fois par minute (par instance du serveur)
export const NOUVEAUTES_JOURS_VISITE = 2;     // jamais le jour de la toute première visite : 2 jours de visite au moins

// --- Amis, présence, rejoindre (docs/consigne-amis.md) ---------------------------
// Une amitié relie deux profils anonymes ; on ajoute un ami par son pseudo
// exact (pas de recherche), il accepte ou refuse. Tout est décidé par le serveur.
export const AMIS_MAX = 50;                   // amis acceptés au plus par profil
export const AMIS_ATTENTE_MAX = 20;           // demandes envoyées encore sans réponse, au plus
export const AMIS_RECUES_MAX = 50;            // demandes reçues sans réponse au plus : au-delà, les nouvelles sont refusées (sans le dire à l'envoyeur)
export const AMIS_ESSAIS_HEURE = 10;          // demandes tentées par profil et par heure (pseudo inconnu compris : pas de parcours des pseudos)
export const AMIS_ESSAIS_HEURE_ADRESSE = 30;  // … et par adresse et par heure (une école partage souvent une adresse)
export const AMIS_NIVEAU_MIN = 2;             // niveau minimal pour envoyer une demande (écarte les profils créés par des robots)
export const AMIS_TURNSTILE = false;          // true : contrôle anti-robot (Turnstile, action « ami ») à chaque demande envoyée, si les limites ne suffisent plus
export const AMIS_DEMANDE_JOURS = 30;         // demande sans réponse effacée au bout de 30 jours
export const PRESENCE_ACTIVE = true;          // false : présence et « Rejoindre » coupés partout (la liste d'amis et le classement restent)
export const PRESENCE_INTERVALLE_S = 120;     // signal de présence toutes les 2 minutes, seulement tant que la page est visible
export const PRESENCE_ECART_MIN_S = 10;       // jamais deux signaux à moins de 10 s (changements d'état rapprochés : regroupés)
export const PRESENCE_HORS_LIGNE_S = 300;     // sans signal depuis 5 minutes : hors ligne
export const PRESENCE_TICKET_HEURES = 12;     // validité du ticket de présence (signé par le site) que le navigateur présente au serveur de présence
export const PRESENCE_ECRITURE_S = 30;        // le serveur de présence recopie son état en mémoire dans son stockage au plus toutes les 30 s (jamais dans D1)
export const PRESENCE_PAUSE_ERREUR_MIN = 15;  // serveur de présence en panne ou quota atteint : plus de signal pendant 15 minutes (mode dégradé)
export const AMIS_ACTUALISER_S = 30;          // page Amis et classement entre amis : actualisés toutes les 30 s tant que la page est visible
export const AMIS_ACTUALISER_MIN_S = 10;      // bouton « Actualiser » : une fois toutes les 10 s au plus (navigateur, et serveur par profil)
export const AMIS_CLASSEMENT_CACHE_S = 180;   // classement entre amis gardé 3 minutes dans le cache de Cloudflare (la présence, elle, est relue)
export const REJOINDRE_DEPUIS = '2026-11-03'; // jeu multijoueur ajouté depuis cette date : "rejoindre": true obligatoire (validate-games.mjs ; les plus anciens sont adaptés peu à peu)

// --- Conservation ------------------------------------------------------------------
export const GAINS_JOURS_GARDES = 400;        // gains par jour (classements) gardés 13 mois, puis effacés
export const PROFIL_INACTIF_JOURS = 730;      // profil sans aucune visite depuis 2 ans : effacé avec tout ce qui s'y rattache
export const LIMITES_JOURS_GARDES = 2;        // traces des limites anti-robots (créations, essais) gardées 2 jours

// --- Rangs ------------------------------------------------------------------------------
// Nom donné à une tranche de niveaux (« Niveau 52 · Légende ») ; chaque rang a
// son aura autour de l'avatar sur la page de profil (dessin : public/avatars.js).
// niveau : premier niveau du rang. L'identifiant sert aux textes (rang.<id>).
export const RANGS = [
  { id: 'apprenti', niveau: 1 },
  { id: 'explorateur', niveau: 10 },
  { id: 'aventurier', niveau: 20 },
  { id: 'heros', niveau: 30 },
  { id: 'champion', niveau: 40 },
  { id: 'legende', niveau: 50 },
  { id: 'titan', niveau: 70 },
  { id: 'cosmique', niveau: 90 },
];

// --- Avatars et cadres (déblocages) --------------------------------------------------
// avatar : { id, picto, niveau } (niveau requis) ou { id, picto, badge } (badge requis).
// L'identifiant ne change jamais (il est gardé dans la base) ; le picto (emoji)
// ne sert plus qu'en secours : le dessin de chaque avatar est dans public/avatars-dessins.js.
// Ordre de la liste : ordre d'affichage sur la page de profil (le premier est l'avatar par défaut).
export const AVATARS = [
  { id: 'chat', picto: '🐱', niveau: 1 },
  { id: 'chien', picto: '🐶', niveau: 1 },
  { id: 'lapin', picto: '🐰', niveau: 1 },
  { id: 'poussin', picto: '🐥', niveau: 1 },
  { id: 'poisson', picto: '🐟', niveau: 1 },
  { id: 'tortue', picto: '🐢', niveau: 1 },
  { id: 'cheval', picto: '🐴', niveau: 2 },
  { id: 'renard', picto: '🦊', niveau: 3 },
  { id: 'panda', picto: '🐼', niveau: 4 },
  { id: 'grenouille', picto: '🐸', niveau: 5 },
  { id: 'hibou', picto: '🦉', niveau: 6 },
  { id: 'koala', picto: '🐨', niveau: 7 },
  { id: 'pingouin', picto: '🐧', niveau: 8 },
  { id: 'hamster', picto: '🐹', niveau: 9 },
  { id: 'tigre', picto: '🐯', niveau: 10 },
  { id: 'pirate', picto: '🏴‍☠️', niveau: 11 },
  { id: 'dauphin', picto: '🐬', niveau: 12 },
  { id: 'cavaliere', picto: '🏇', niveau: 13 },
  { id: 'robot', picto: '🤖', niveau: 14 },
  { id: 'astronaute', picto: '🧑‍🚀', niveau: 15 },
  { id: 'lion', picto: '🦁', niveau: 16 },
  { id: 'plongeuse', picto: '🤿', niveau: 17 },
  { id: 'fusee', picto: '🚀', niveau: 18 },
  { id: 'magicien', picto: '🧙', niveau: 19 },
  { id: 'dinosaure', picto: '🦖', niveau: 20 },
  { id: 'ninja', picto: '🥷', niveau: 20 },
  { id: 'archere', picto: '🏹', niveau: 22 },
  { id: 'pilote', picto: '🏎️', niveau: 23 },
  { id: 'licorne', picto: '🦄', niveau: 25 },
  { id: 'ceinture-noire', picto: '🥋', niveau: 25 },
  { id: 'sorciere', picto: '🧙‍♀️', niveau: 27 },
  { id: 'yeti', picto: '❄️', niveau: 28 },
  { id: 'dragon', picto: '🐉', niveau: 30 },
  { id: 'super-heros', picto: '🦸', niveau: 30 },
  { id: 'gardien-glace', picto: '🧊', niveau: 33 },
  { id: 'heroine-eclair', picto: '⚡', niveau: 35 },
  { id: 'chevalier', picto: '🛡️', niveau: 37 },
  { id: 'gardienne-foret', picto: '🌿', niveau: 39 },
  { id: 'extraterrestre', picto: '👽', niveau: 40 },
  { id: 'robot-geant', picto: '🦾', niveau: 40 },
  { id: 'samourai', picto: '🏯', niveau: 42 },
  { id: 'pilote-spatial', picto: '🛸', niveau: 44 },
  { id: 'cyber-ninja', picto: '🕶️', niveau: 45 },
  { id: 'golem', picto: '🪨', niveau: 47 },
  { id: 'loup-etoile', picto: '🐺', niveau: 48 },
  { id: 'couronne', picto: '👑', niveau: 50 },
  { id: 'chevalier-or', picto: '⚜️', niveau: 50 },
  { id: 'reine-glace', picto: '💎', niveau: 53 },
  { id: 'griffon', picto: '🦅', niveau: 56 },
  { id: 'dragon-feu', picto: '🔥', niveau: 60 },
  { id: 'sorcier-supreme', picto: '🔮', niveau: 64 },
  { id: 'roi-des-mers', picto: '🐙', niveau: 67 },
  { id: 'sentinelle', picto: '🌌', niveau: 70 },
  { id: 'titan-solaire', picto: '☀️', niveau: 75 },
  { id: 'dragon-glace', picto: '🐲', niveau: 80 },
  { id: 'gardienne-lunaire', picto: '🌙', niveau: 85 },
  { id: 'phenix', picto: '🐦‍🔥', niveau: 90 },
  { id: 'dragon-cosmique', picto: '🪐', niveau: 95 },
  { id: 'mascotte', picto: '🎮', niveau: 100 },
  { id: 'arc-en-ciel', picto: '🌈', badge: 'serie-7' },
  { id: 'soleil', picto: '🌞', badge: 'serie-30' },
  { id: 'etoile', picto: '🌟', badge: 'etoiles-parfait' },
  { id: 'trophee', picto: '🏆', badge: 'collection-10' },
  { id: 'manette', picto: '🎮', badge: 'multi-victoires-1' },
  { id: 'medaille', picto: '🏅', badge: 'multi-humains-5' },
];

// cadre (contour de l'avatar dans la pastille, le profil et le classement) :
// mêmes règles. Dessin de chaque cadre : public/avatars.js.
export const CADRES = [
  { id: 'aucun', niveau: 1 },
  { id: 'bronze', niveau: 5 },
  { id: 'argent', niveau: 15 },
  { id: 'or', niveau: 30 },
  { id: 'braise', niveau: 40 },
  { id: 'eclair', niveau: 50 },
  { id: 'diamant', niveau: 60 },
  { id: 'plasma', niveau: 70 },
  { id: 'nebuleuse', niveau: 80 },
  { id: 'supernova', niveau: 90 },
  { id: 'cosmique', niveau: 100 },
  { id: 'arc-en-ciel', badge: 'serie-14' },
  { id: 'etoile', badge: 'etoiles-500' },
  { id: 'couronne', badge: 'podium-mois-1' },  // 1er du classement général d'un mois
];

// ==========================================================================
// Calculs tirés des réglages (même résultat dans le navigateur et le serveur).
// ==========================================================================

/** XP totale nécessaire pour atteindre le niveau n (1 → 0). */
export function seuilNiveau(n) {
  const niveau = Math.max(1, Math.min(NIVEAU_MAX, Math.floor(n)));
  if (niveau <= NIVEAUX_PREMIERS.length) return NIVEAUX_PREMIERS[niveau - 1];
  const k = NIVEAUX_PREMIERS.length;
  let seuil = NIVEAUX_PREMIERS[k - 1];
  let hausse = NIVEAUX_PREMIERS[k - 1] - NIVEAUX_PREMIERS[k - 2];
  for (let i = k + 1; i <= niveau; i++) {
    hausse += NIVEAU_HAUSSE;
    seuil += hausse;
  }
  return seuil;
}

/** Niveau correspondant à une XP totale. */
export function niveauPourXp(xp) {
  let n = 1;
  while (n < NIVEAU_MAX && seuilNiveau(n + 1) <= xp) n++;
  return n;
}

/** Rang d'un niveau : { id, niveau } (le dernier rang dont le premier niveau est atteint). */
export function rangPourNiveau(n) {
  let rang = RANGS[0];
  for (const r of RANGS) if (n >= r.niveau) rang = r;
  return rang;
}

/** Badges rares possibles, dans l'ordre d'affichage : [{ id, famille, seuil? }]. */
export function listeBadges() {
  return [
    ...PALIERS_TERMINES.map((s) => ({ id: `collection-${s}`, famille: 'collection', seuil: s })),
    { id: 'etoiles-parfait', famille: 'etoiles' },
    ...PALIERS_ETOILES.map((s) => ({ id: `etoiles-${s}`, famille: 'etoiles', seuil: s })),
    ...PALIERS_SERIE.map((s) => ({ id: `serie-${s}`, famille: 'serie', seuil: s })),
    ...PALIERS_NIVEAU.map((s) => ({ id: `niveau-${s}`, famille: 'niveau', seuil: s })),
    ...PALIERS_MULTI_PARTIES.map((s) => ({ id: `multi-parties-${s}`, famille: 'multi', seuil: s })),
    ...PALIERS_MULTI_VICTOIRES.map((s) => ({ id: `multi-victoires-${s}`, famille: 'multi', seuil: s })),
    ...PALIERS_MULTI_HUMAINS.map((s) => ({ id: `multi-humains-${s}`, famille: 'multi', seuil: s })),
    { id: 'multi-robot', famille: 'multi' },
    { id: 'multi-serie', famille: 'multi', seuil: SERIE_MULTI_VICTOIRES },
    ...['semaine', 'mois'].flatMap((periode) => [1, 2, 3].map((place) => ({ id: `podium-${periode}-${place}`, famille: 'podium' }))),
    ...PALIERS_PODIUMS.map((s) => ({ id: `podiums-${s}`, famille: 'podium', seuil: s })),
    ...PALIERS_PODIUM_VICTOIRES.map((s) => ({ id: `podium-victoires-${s}`, famille: 'podium', seuil: s })),
  ];
}

/** L'élément (avatar ou cadre) est-il débloqué pour ce niveau et ces badges (ensemble d'id) ? */
export function estDebloque(element, niveau, badges) {
  if (!element) return false;
  if (element.badge) return badges.has(element.badge);
  return niveau >= (element.niveau || 1);
}
