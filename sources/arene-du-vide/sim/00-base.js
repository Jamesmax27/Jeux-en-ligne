/* Arène du Vide — simulation (bloc jel-sim, contrat du moteur temps réel du site : docs/cadrage-temps-reel.md).
 *
 * Tout ce qui décide d'un match est ici : arènes (blocs, rampes, tremplins, téléporteurs, gravité),
 * corps des pilotes, tirs, boules d'énergie, bonus, règles (chacun pour soi, équipes, drapeau, zones),
 * robots. Le même code tourne sur l'appareil de chaque joueur, sur le serveur (partie relayée) et dans
 * les contrôles : aucun accès à la page, aucune horloge, hasard tiré de l'état (alea), nombres à virgule
 * calculés seulement avec + − × ÷ et JEL_TR.flottant (mêmes résultats partout).
 *
 * LE JOUEUR EST MAÎTRE DE SON CORPS : l'appareil déplace son pilote sans attendre (même fonction
 * physique que la simulation, outils.physique) et envoie sa position 10 fois par seconde (ordre BOUGER),
 * que la simulation vérifie (vitesse, murs) et rogne. LE TIREUR A RAISON : le rayon touche ce que le
 * tireur a vu toucher ; la simulation ne vérifie que la vraisemblance (cadence, portée, cible vivante,
 * direction). Les coups sont réglés dans pas(), tous ensemble : deux pilotes peuvent s'éliminer au même
 * instant, et le camp 0 n'est pas avantagé.
 *
 * REPÈRE : x vers l'est, y vers le haut, z vers le sud ; mètres. Lacet 0 = regard vers −z (nord),
 * positif vers l'est : avant = (sin lacet, 0, −cos lacet). Tangage positif vers le haut.
 *
 * Fichiers recopiés à la suite dans le bloc jel-sim par sources/arene-du-vide/assembler.mjs.
 */
window.JEL_SIM = (function () {
  'use strict';

  var TR = window.JEL_TR;
  var F = TR.flottant;
  var PI = 3.141592653589793, DEUX_PI = 6.283185307179586, DEMI_PI = 1.5707963267948966;
  var TICK = 0.05;                     // 20 ticks par seconde (reglages.tickMs)
  var INF = 1e9;

  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function abs(v) { return v < 0 ? -v : v; }
  function angleNorm(a) {
    if (!(a === a) || a > 1e6 || a < -1e6) return 0;
    while (a > PI) a -= DEUX_PI;
    while (a < -PI) a += DEUX_PI;
    return a;
  }
  function tournerVers(a, b, pas) {
    var d = angleNorm(b - a);
    if (d > pas) d = pas; else if (d < -pas) d = -pas;
    return angleNorm(a + d);
  }
  function dist2(ax, ay, az, bx, by, bz) { var dx = bx - ax, dy = by - ay, dz = bz - az; return dx * dx + dy * dy + dz * dz; }
  function dist2h(ax, az, bx, bz) { var dx = bx - ax, dz = bz - az; return dx * dx + dz * dz; }
  // Arrondi au centième (positions envoyées en centimètres, gardées ainsi dans l'état : état plus court).
  function cm(v) { return Math.round(v * 100) / 100; }
  function mrad(v) { return Math.round(v * 1000) / 1000; }
  // Direction (lacet, tangage) d'un vecteur.
  function lacetDe(dx, dz) { return F.atan2(dx, -dz); }
  function tangageDe(dx, dy, dz) { return F.atan2(dy, F.sqrt(dx * dx + dz * dz)); }
  // Vecteur unitaire d'une direction (lacet, tangage).
  function versDe(l, t, s) {
    s = s || [0, 0, 0];
    var ct = F.cos(t);
    s[0] = F.sin(l) * ct; s[1] = F.sin(t); s[2] = -F.cos(l) * ct;
    return s;
  }

  // Hasard du bâtisseur (jamais celui de l'état) : suite fixée par une graine entière.
  function Hasard(graine) {
    var a = graine >>> 0;
    return function (n) {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      t = (t ^ (t >>> 14)) >>> 0;
      return n > 1 ? t % n : 0;
    };
  }
  // Mélange de trois entiers (décisions des robots sans toucher au hasard de l'état).
  function melange(a, b, c) {
    var h = Math.imul((a | 0) ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((b | 0) + 0x632BE5AB, 0xC2B2AE35) ^ Math.imul(c | 0, 0x27D4EB2F);
    h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12;
    return h >>> 0;
  }

  // --- Sorties (sons, effets, annonces) : jamais dans l'état ------------------
  // { type, a, b, c, d, e, f, g } : lues puis vidées par le jeu ; sur le serveur, personne ne les lit,
  // la liste est vidée au-delà de 600 entrées.
  var sorties = [];
  function sortie(type, a, b, c, d, e, f, g) {
    if (sorties.length > 600) sorties.length = 0;
    sorties.push({ type: type, a: a, b: b, c: c, d: d, e: e, f: f, g: g });
  }

  // --- Réglages (équilibrage) --------------------------------------------------
  // Distances en mètres, vitesses en m/s, durées en ticks (20 = 1 s) sauf mention.
  var R = {
    rayon: 0.4,             // demi-largeur du corps (boîte de 0,8 × 1,8 × 0,8 m)
    hauteur: 1.8,
    oeil: 1.62,             // hauteur des yeux (origine des tirs)
    marche: 0.55,           // marche franchie sans sauter
    vitesse: 8.4,           // course (m/s)
    accelSol: 80, accelAir: 22, frein: 12,
    gravite: 24,            // m/s² (gravité faible : × la valeur de la zone)
    saut: 8.0,              // vitesse verticale du saut (≈ 1,15 m en pas de 50 ms : robots ; 1,27 m en pas de 1/60 s : appareil)
    saut2: 7.2,             // double saut (propulseurs du dos)
    chuteMax: 44,
    vie: 100, vieMax: 100, megaMax: 200, armureMax: 100, absorbe: 0.66,
    // arme : rayon (tir 1) et boule d'énergie (tir 2)
    rayonDegats: 40, rayonTete: 64, rayonRecharge: 13, portee: 180,
    bouleDegats: 62, bouleZone: 3.4, bouleVitesse: 24, bouleVie: 56, bouleRebonds: 3, bouleRecharge: 17,
    bouleRecul: 12, bouleRayon: 0.22, soiMeme: 0.45,
    reapparition: 24,       // 1,2 s après une élimination
    protection: 40,         // 2 s de bouclier à l'apparition (perdu au premier tir)
    credit: 90,             // une chute dans le vide compte pour le dernier tireur, 4,5 s au plus avant
    // bonus (durées en ticks)
    bonusDuree: 400, invisibleDuree: 300,
    reapparitionObjet: { sante: 360, mega: 1000, armure: 600, degats: 1100, bouclier: 1100, vitesse: 900, invisible: 1200 },
    ramasser: 1.3,          // distance de ramassage (m, au centre du corps)
    vitesseBonus: 1.35, bouclierDegats: 0.35,
    megaPerte: 20,          // au-dessus de 100 : −1 point de vie toutes les 20 ticks
    // drapeau
    drapeauPrise: 1.5, drapeauRetour: 500,
    // zones
    zoneCapture: 60,        // ticks pour prendre une zone seul (plus vite à plusieurs)
    zonePoint: 30,          // un point par zone tenue toutes les 30 ticks (1,5 s)
    // phases
    preparationEquipes: 200, // 10 s pour changer d'équipe (équipes avec au moins 2 vrais joueurs)
    compteARebours: 60,      // 3 s
    prolongationMax: 2400,   // 2 min de mort subite au plus
    // vérification des positions envoyées par les appareils
    vitesseMaxPlausible: 34, // m/s (tremplins compris)
    marge: 1.2,
    // le tireur a raison : la simulation garde les positions des 30 derniers ticks (1,5 s) et juge un rayon
    // d'après le tick que l'appareil affichait ; le point touché doit être à moins de 3 m du pilote à ce moment-là
    historique: 30, ecartTir: 3,
    // robots
    robotVoit: 90, robotVoitInvisible: 10,
    // ascenseurs : colonne qui porte le pilote du pied au palier du haut (m/s), puis l'en sort vers le palier
    ascenseur: 6.5, ascenseurRayon: 0.95, ascenseurSortie: 5, ascenseurHop: 3.5,
    // portes automatiques : ouvertes tant qu'un pilote vivant est à moins de 4,5 m (2,6 m en hauteur)
    porteDistance: 4.5, porteHauteur: 2.6,
    // zones dangereuses (dégâts par tick, armure ignorée) : 0 lave, 1 acide, 2 plasma
    danger: [3, 2, 4]
  };

  // Types d'ordres
  var O_BOUGER = 1, O_RAYON = 2, O_BOULE = 3, O_EQUIPE = 4;
  // Règles
  var RG_CPS = 0, RG_ELIM = 1, RG_DRAP = 2, RG_ZONE = 3;
  // Bonus (index du tableau bo d'un pilote)
  var B_DEGATS = 0, B_BOUCLIER = 1, B_VITESSE = 2, B_INVISIBLE = 3;
  var OBJETS = ['sante', 'mega', 'armure', 'degats', 'bouclier', 'vitesse', 'invisible'];
