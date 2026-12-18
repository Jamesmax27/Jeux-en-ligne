# « Casse en Douce » — cadrage (braquage coopératif en 3D, vue à la première personne)

> Cahier des charges du propriétaire collé le 28 novembre 2026 (« Jeu de braquage coopératif 3D », nom : Casse en Douce), complété le même jour : « très complet, très varié, des lieux très détaillés et surtout très grands ».
> À lire avec `docs/cadrage-temps-reel.md` (moteur temps réel, sections 5, 16 et 17), `docs/cadrage-dernier-sas.md` (jeu d'action dans un moteur à ticks), `CONSIGNES-JEU.md` et `CLAUDE.md`.
> Sources du jeu : `sources/casse-en-douce/` ; ne jamais modifier `games/casse-en-douce/index.html` à la main (`node sources/casse-en-douce/assembler.mjs`).

## 1. Décisions du propriétaire (cahier des charges)

| Sujet | Décision |
| --- | --- |
| Jeu | braquage **tout en discrétion, sans arme**, en 3D, **vue à la première personne**, seul ou en coopération de 2 à 4 |
| Format | **une seule page HTML** (règle du site), réseau par le lanceur comme les autres jeux |
| Niveaux | la règle des 20 niveaux **ne s'applique pas** à ce jeu (pas de `"consignes": 2`) |
| But | voler le plus d'objets possible et **repartir avec** ; l'argent débloque des **rangs de voleur** (plus de cinq, capacités cumulées) |
| Lieux | version 1 : **Maison, Musée, Banque** ; ensuite **Yacht** (décidé), puis villa, bijouterie, casino, train (proposés) |
| Ampleur | « plus complet que Le Dernier Sas », lieux **grands**, variés, très détaillés |
| Liberté | Claude ajuste, remplace ou ajoute (lieux, objets, rangs, règles, valeurs) ; les lignes « Décidé » restent |
| Commandes | tactile (téléphone, tablette) **et** clavier-souris |

Critères de validation de la version 1 (cahier, section 9) : mission complète en solo dans chacun des trois lieux ; partie à 4 sans écart visible (gardes, objets, alerte) ; un garde voit dans son cône et jamais à travers un mur ; argent gagné = somme des objets sortis ÷ nombre de joueurs ; rangs achetables, capacités actives, progression gardée après fermeture ; une mission échouée ne retire ni argent ni rang.

## 2. Choix de Claude (à corriger si besoin)

- **Identifiant** `casse-en-douce` ; genre `aventure`, genre secondaire `strategie`, univers `ville` ; **âge « 13+ »** (choix du propriétaire du 28 novembre 2026, comme « Le Casse de la Tour Opaline » : on y joue un voleur ; ton de dessin animé, aucune arme, personne n'est blessé ; « Conseillé dès 13 ans » sur l'écran titre, clé `titre.age`).
- **Moteur en ligne** : celui du Dernier Sas (`jel-tr` + `jel-sim`, mode `coop` à 4 camps, partie rapide, partie privée par code de salon). Aucun changement du moteur, du lanceur ni du Worker.
- **Places libres vides** : contrairement au Dernier Sas, une place sans joueur n'est pas un robot coéquipier (un robot qui se ferait repérer gâcherait l'infiltration). Un camp tenu par « le robot » (`ctl` ≠ 0 : place libre, joueur parti ou coupé) est un voleur **absent** : invisible pour les gardes, il réapparaît là où il était si le joueur revient. Le robot de contrôle le sait par `essais.placesVides` (section 9).
- **Trois contrats par lieu** (`config.niveau` 1 à 3 : Repérage, Pro, Légende) : plus de gardes, caméras plus vives, compte à rebours plus court, butin plus riche. Trois étoiles par contrat (butin minimal, aucune alarme, objet rare).
- **Rendu** : moteur WebGL2 écrit pour le jeu (intérieurs de nuit : lumière des lampes cuite par pièce, lampes torches des gardes avec ombres, matières calculées, aucune image).
- **Lieux décrits par un plan** (pièces rectangulaires sur une grille d'un mètre, murs sur les arêtes, plusieurs étages), **meublés par le code** selon le type de pièce : c'est ce qui permet des lieux grands et détaillés sans les dessiner à la main.

## 3. Boucle de jeu

1. **Repaire** (menu) : argent, rang (achat du suivant), lieux débloqués et étoiles, contrat, « Commencer » (seul) ou « Jouer en ligne ».
2. **Infiltration** : départ à la camionnette (ou au canot), entrée par un des accès, exploration, fouille, vol.
3. **Sortie** : retour au point d'extraction ; on peut y vider son sac et repartir à l'intérieur.
4. **Bilan** : butin, part de chacun, étoiles, retour au repaire.

Une mission dure de 6 à 15 minutes (le serveur arrête une partie relayée à 20 minutes : chacun finit alors sur son appareil).

## 4. Règles

### Butin
- Chaque objet : valeur, encombrement (places du sac), temps de prise. Petits (1 place), moyens (2 à 4 places), **gros** (portés à deux mains, hors du sac : vitesse divisée par deux, normale si un coéquipier aide à porter ; lâché = bruit, posé doucement = silence).
- Placement **tiré au hasard à chaque partie** parmi les emplacements du lieu (tables, étagères, vitrines, murs, socles, coffres) ; une partie est cachée dans des **meubles à fouiller** (tiroirs, armoires, bureaux).
- **Objet rare** par lieu, mieux protégé (coffre, lasers, vitrine sous alarme).
- Compté : ce qui est **déposé à l'extraction** ou **dans le sac d'un joueur qui sort**. Argent de chacun = total sorti ÷ nombre de joueurs de la mission.

### Détection
- **Gardes** : cône de vision (portée et angle), jamais à travers un mur, une porte fermée ou un meuble haut ; un voleur accroupi derrière un meuble bas est caché. La jauge de détection monte selon la distance, la **lumière** (pièce éclairée, lampe torche du garde, zone d'ombre), la posture et le mouvement. **Ouïe** : course, vitrine forcée, gros objet lâché, leurre.
- **Caméras** (balayage), **lasers** (fixes, clignotants ; on passe accroupi sous un faisceau haut), **habitants** endormis (bruit et lumière les réveillent ; certains se lèvent la nuit), **chien** (aboie : bruit).
- **Calme → Soupçon** (un garde vient voir) **→ Alarme** (compte à rebours avant la police : 90, 75 ou 60 s selon le contrat). La **méfiance** monte avec chaque anomalie découverte (vitrine vide, porte forcée, lumière éteinte, coupure de courant) : rester longtemps rapporte plus et coûte plus cher.
- **Cachettes** : armoires, casiers, dessous de table ou de lit, rideaux, et toutes les zones d'ombre.
- **Attrapé** : en coopération, le voleur est immobilisé et un coéquipier le libère ; seul, ou toute l'équipe attrapée : mission échouée. Compte à rebours écoulé : ceux qui sont encore dedans sont pris ; la mission est réussie si au moins un voleur est sorti.
- Mission échouée : butin de la mission perdu, argent et rangs gardés.

### Moyens
Discrétion (accroupi, marche, ombre), cachettes, portes (crochetage), interrupteurs, tableau électrique (coupure de courant), boîtiers (alarme, lasers, caméras), et les capacités des rangs. Aucune arme.

### Rangs (prix croissants, capacités cumulées)

| Rang | Nom | Capacité |
| --- | --- | --- |
| 1 | Pickpocket | sac de 6 places |
| 2 | Chapardeur | sac de 10 places |
| 3 | Rôdeur | pas silencieux (la course s'entend deux fois moins loin) |
| 4 | Cambrioleur | crochetage deux fois plus rapide |
| 5 | Monte-en-l'air | grappin (balcons, toits, verrières) |
| 6 | Perceur de coffres | coffres ouverts deux fois plus vite, sac de 12 places |
| 7 | Pirate | brouilleur de caméras |
| 8 | Illusionniste | leurre sonore |
| 9 | Fantôme | court moment d'invisibilité |
| 10 | Maître voleur | gardes visibles à travers les murs, sac de 14 places |

Les lieux se débloquent dans l'ordre, selon le rang.

## 5. Lieux

Chaque lieu : au moins deux entrées, un point d'extraction, plusieurs étages, des rondes tirées parmi plusieurs parcours, un objet rare. Liste et état : section 10.

## 6. Architecture du fichier

```text
index.html                    (assemblé par sources/casse-en-douce/assembler.mjs)
├─ jel-i18n-textes, jel-i18n, jel-sauvegarde, jel-tr     modules communs (i18n-jeu.mjs)
├─ jel-sim        simulation : données, plans des lieux, bâtisseur, gardes, alerte, butin (contrat jel-sim)
├─ ced-…          rendu : moteur, matières, images peintes, modèles, lieux, scène (section 11)
├─ ced-son        sons et musique (Web Audio)
└─ ced-jeu        commandes, caméra, interface, repaire, salon en ligne, sauvegarde
```

- **Simulation** (`sources/casse-en-douce/sim/*.js`, recopiés à la suite) : tick de 50 ms, délai d'entrée d'un tick, nombres à virgule avec + − × ÷ et `JEL_TR.flottant`. Le **lieu bâti** (grille, murs, meubles, emplacements, rondes, lumière de chaque case) est refait d'après son identifiant et gardé dans un cache hors de l'état ; l'état ne contient que ce qui bouge (voleurs, gardes, habitants, objets, portes, alerte).
- **Le joueur est maître de son corps** (comme dans Le Dernier Sas) : son appareil le déplace sans attendre et envoie sa position 10 fois par seconde ; la simulation refuse l'impossible (vitesse, murs). Tout le reste (gardes, détection, objets, portes, alerte) est dans la simulation : tous les appareils voient la même chose.
- **Actions à durée** (prendre, fouiller, crocheter, percer, libérer) : un ordre commence l'action, la simulation compte le temps tant que le voleur reste à portée.

## 7. Plan d'un lieu (format)

Grille de cases d'un mètre, `etages` empilés (3,2 m). Une pièce = `[id, type, x, y, largeur, hauteur]` ; deux rectangles de même `id` forment une pièce en L. Les murs naissent entre deux cases de pièces différentes. `liens` : portes posées sur le mur commun (`porte`, `verrou`, `ouverte`, `large`, `double`, `vitree`, `alarme`, `badge`, `blindee`). `escaliers`, `fenetres`, `speciaux` (extraction, objet rare, boîtiers), `rondes`. Le type de pièce donne le sol, les murs, l'éclairage et la recette d'ameublement.

Outil de contrôle : `node sources/casse-en-douce/outils/plan.mjs <lieu>` dessine le plan bâti (une image par étage).

## 8. Ordres (entiers)

`BOUGER [1, x, y, étage, lacet, drapeaux]` (millimètres, milliradians ; drapeaux : accroupi, course, lampe), `AGIR [2, genre, cible]`, `ARRETER [3]`, `PORTE [4, n]`, `LACHER [5, doucement]`, `GADGET [6, n, x, y, cible]`, `MARQUER [7, x, y, étage, genre]`, `EQUIPER [8, rang, tenue]`, `SORTIR [9]`.

## 9. Contrôles

- `node scripts/tester-casse-en-douce.mjs` : plans (pièces reliées, entrées, extraction, rondes praticables, emplacements atteignables), règles (cône de vision et murs, partage du butin, échec sans perte), missions jouées par un voleur d'essai dans chaque lieu.
- `node scripts/tester-temps-reel.mjs casse-en-douce` : déterminisme, rejeu, reprise, Worker. `essais.placesVides` : pas de robots coéquipiers ; à la place de la comparaison des niveaux de robots, la partie sans joueur finit par un abandon et les missions jouées par les voleurs d'essai finissent.
- Contrôles habituels du site : `validate-games --jouer`, `tester-sauvegarde`, `check-i18n`, `regles-seo`, `verifier-seo`, `controle-taxonomie`.

## 10. État (28 novembre 2026)

Version 1 faite, sur la branche `casse-en-douce`. Résumé dans `CLAUDE.md`, section 14.

### Lieux bâtis (6)

| Lieu (rang) | Grille et niveaux | Pièces | Meubles | Emplacements de butin | Cachettes | Caméras, lasers | Rondes | Objet rare |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Le Pavillon `maison` (1) | 46 × 40, cave, rez-de-chaussée, étage | 34 | 209 | 218 | 28 | aucune | 1 (habitants, chien) | Saphir de grand-mère |
| La Galerie des Joailliers `bijouterie` (2) | 56 × 44, sous-sol, passage, étage | 27 | 260 | 386 | 8 | 6 et 6 | 3 | Étoile du Passage |
| La Villa des Hauts `villa` (3) | 64 × 52, cave, rez-de-chaussée, étage | 30 | 269 | 240 | 33 | 6 et 5 | 4 | Masque d'or |
| Le Grand Musée `musee` (4) | 72 × 56, réserves, galeries, étage, toit | 43 | 461 | 501 | 30 | 9 et 9 | 5 | Couronne des Sept Lunes |
| Le Yacht Belle Étoile `yacht` (5) | 30 × 72, trois ponts | 31 | 129 | 159 | 19 | 5 et 2 | 5 | Œuf du Tsar |
| La Banque Centrale `banque` (6) | 60 × 50, sous-sol, hall, étage | 42 | 371 | 535 | 35 | 11 et 8 | 6 | Lingot numéro un |

Chaque lieu a 3 contrats (Repérage, Coup de pro, Légende) et 3 étoiles par contrat : 18 contrats, 54 étoiles. Le butin, les gardes et leur point de départ changent à chaque partie (graine). Autour du plan : le quartier (immeubles aux fenêtres allumées), la lisière d'un bois (villa) ou la mer avec d'autres bateaux (yacht) — décor seul, hors de la simulation (`alentours` du plan, `rendu/monde.js`).

Le **casino** et le **train** ont leurs types de pièces, leurs meubles et leur butin dans `sim/10-donnees.js`, mais pas encore de plan : ils n'apparaissent pas dans le jeu (`JEL_SIM.cartes` ne liste que les lieux qui ont un plan).

### Mesures

- Fichier : 658 Ko à la version 1, 1 240 Ko à la version 4 (limite 2 048 Ko), aucune image ni bibliothèque ; simulation : 190 Ko.
- Simulation : 0,04 à 0,25 ms par tick de 50 ms, instantané de 4 à 6 Ko, rejeu et reprise identiques.
- Rendu : voir la section 11 (la version 1 comptait 100 000 à 260 000 sommets).

### Contrôles passés

- `node scripts/tester-casse-en-douce.mjs` (dans `validate.yml`) : les critères de la section 9 du cahier des charges — plans sans défaut, au moins 2 entrées et 1 sortie, butin et gardes placés autrement à chaque graine, un seul objet rare ; aucun garde ne voit à travers un mur (4 774 murs essayés des deux côtés, 3 532 tirages au hasard contrôlés par un calcul à part), vu dans le cône, jamais dans le dos de loin ; un voleur pris seul fait échouer la mission, qui ne rapporte rien ; mission complète réussie en solo dans les 6 lieux ; à 2, 3 et 4, part de chacun = somme des objets sortis ÷ nombre de joueurs ; 10 rangs, rang appliqué, capacité « Fantôme » ; même partie à 4 rejouée au bit près.
- `node scripts/tester-temps-reel.mjs casse-en-douce` : « Temps réel : tout est bon » (déterminisme à 1, 2, 3 et 4 joueurs, places vides, Worker avec de faux Durable Objects, salon privé).
- `validate-games --jouer` (100 % de la largeur sur ordinateur, affiche, images du jeu), `tester-sauvegarde`, `check-i18n` (avec navigateur), `regles-seo`, `verifier-seo`, `controle-taxonomie`.
- Captures dans le vrai jeu : les 6 lieux, téléphone droit et couché, ordinateur, en français, anglais, espagnol et allemand.

### Outils de mise au point (`sources/casse-en-douce/outils/`)

- `assembler.mjs` (un cran au-dessus) : sources → `games/casse-en-douce/index.html`, puis textes (`i18n-jeu.mjs --assembler`). **Ne jamais retoucher le jeu assemblé à la main** : `validate.yml` le réassemble et compare.
- `plan.mjs` : bâtit les lieux, liste leurs défauts, dessine chaque niveau (`captures/casse-en-douce/plan-<lieu>-<n>.png`).
- `essai.mjs <lieu> [--niveau n] [--joueurs n] [--parties n] [--journal]` : missions jouées par le voleur d'essai.
- `vue.mjs <lieu> <niveau>,<x>,<z>,<lacet°>[,<tangage°>] … [--lampes 0|1|2]` : rendu 3D d'un point de vue, sans le jeu.
- `jeu.mjs [--tel | --paysage] [--lang xx] [--apercu n | --affiche] étape…` : le jeu assemblé, avec un petit scénario (`clic:`, `attendre:`, `capture:`, `js:`…). `--apercu 4`, `5`, `6` : villa, yacht, galerie.

### Reste à faire, points ouverts

- Essai sur de vrais téléphones, seul puis à 2, 3 et 4 (wifi et 4G) : fluidité du rendu sur un téléphone modeste (le jeu baisse seul la finesse de l'image quand il rame), visée au doigt, lisibilité de nuit.
- Pas de reprise d'une mission en cours après fermeture (la progression — argent, rangs, étoiles — est gardée ; la mission repart du début).
- Une partie en ligne s'arrête sur le serveur au bout de 20 minutes (`DUREE_MAX_MS` du Duel) : chacun continue alors sur son appareil.
- Plans du casino et du train ; d'autres rondes par lieu ; descriptions non passées au humanizer.

## 11. Nouveau rendu (version 4, 17 décembre 2026)

Demande du propriétaire : des pièces, des meubles et des objets plus détaillés, plus réalistes et qu'on reconnaît d'un coup d'œil (choix de conception laissés à Claude). **La simulation n'a pas changé** (aucun fichier de `sim/` touché) : mêmes plans, mêmes meubles aux mêmes places, même équilibre, parties en ligne identiques.

### Fichiers (`sources/casse-en-douce/rendu/` ; ordre d'assemblage : `RENDU` de `outils/charger.mjs`)

| Fichier | Rôle |
| --- | --- |
| `geo.js` | fabrique de formes : boîtes aux arêtes arrondies, tours, tubes, nappes, profils, coussins, anneaux, images |
| `matieres.js` | 42 matières calculées au démarrage (couleur et relief) : parquet, marbre, boiserie, velours, moquette, cuir, toile… |
| `images.js` | images peintes par le code : livres, écrans, cadrans, tableaux, tapis, feuillages… (ni lettre ni chiffre) |
| `gl.js` | moteur WebGL2 : lumière cuite par pièce, lampes mobiles et leurs ombres, reflets, halo, trois niveaux de qualité |
| `modeles.js`, `meubles-maison.js`, `meubles-lieux.js` | outils communs (moulures, pieds, vaisselle, livres…) et 130 meubles |
| `objets.js` | 78 objets à voler, et `garniture` : ce qui remplit un socle ou une vitrine que le tirage a laissé vide (housse, carton, présentoir nu) |
| `ouvrants.js`, `personnages.js` | portes, fenêtres, coffres ; voleurs, gardes, habitants, chien |
| `grandes-salles.js` | caissons, verrières, frises de marbre, aplats peints, squelette suspendu, cheminée, bibliothèque encastrée, grand miroir |
| `habillage.js` | pose du décor : appliques, pilastres, radiateurs, tapis, rosaces, tuyaux, bannières… (table `QUOI` par type de pièce) |
| `facades.js`, `monde.js` | murs extérieurs, toits, jardins, quartier ; du plan bâti aux maillages |
| `scene.js` | ce qui bouge : objets, portes, lasers, caméras, personnages, objet porté à deux mains |

### Règles du décor ajouté

- Il n'existe que dans le rendu : plat au sol, au-dessus de 1,95 m, ou collé au mur sur 19 cm au plus (l'œil du joueur reste à 28 cm du mur et le plan proche de la caméra est à 7 cm : vérifié le nez contre une bibliothèque, une cheminée et un miroir).
- Il ne ressemble jamais à du butin et ne touche pas un emplacement de butin (pas de tableau, pas de bijou).
- Choix assumé : les bibliothèques encastrées et les cheminées de décor ressemblent à des meubles (c'en sont), mais rien n'y est posé qui ressemble à du butin, et seule l'invite « Fouiller » ou « Prendre » signale un vrai meuble de la simulation.
- Les garnitures de socle disparaissent là où la simulation pose un vrai objet.

### Interface en mission

- Les pièces étant plus claires, les jauges « Bruit » et « Lumière » ont leur fond sombre ; une zone vide oubliée entre elles (un « œil » jamais dessiné) est retirée.
- Les capacités (brouilleur, leurre, fantôme) ne couvrent plus rien : au-dessus du sac sur un téléphone droit, à droite du manche sur un téléphone couché. Écran très bas (téléphone couché dans le lanceur) : le plan passe à gauche du bouton pause.
- Scènes posées (affiche, images du jeu) : la partie est vraiment figée ; la mission n'est plus préparée une seconde fois.

### Paliers de qualité (`PALIERS`, `jeu/30-principal.js`)

Sept paliers, du plus beau au plus rapide. Un ordinateur part du premier, un téléphone du troisième ; une image trop lente fait descendre d'un palier (niveau du moteur, lissage, nombre de lampes, finesse). Option « Qualité : basse » : niveau 0 d'emblée.

### Mesures (ordinateur portable, Intel Iris Xe, Edge, 1 280 × 720)

- Sommets fixes : 329 000 (yacht) à 1 039 000 (musée) ; préparation d'un lieu : 0,4 à 1,1 s, plus 0,8 à 1,2 s une seule fois pour les matières.
- Temps par image : 8 à 15 ms au niveau 2, 5 à 9 ms au niveau 1, 2 à 5 ms au niveau 0 (hall du musée, le plus lourd : 18, 13 et 6 ms).
- Carte graphique coupée puis rendue : le décor est refait. Rendu logiciel (sans carte graphique) : le jeu descend de palier et reste jouable à l'image.

### Reste à faire

- **Vitesse et chaleur sur de vrais téléphones : non mesurées.** Si c'est trop lourd, abaisser le premier palier du téléphone (`premierPalier`).
- Les très grandes pièces (suite de la villa, 308 m²) restent peu meublées au milieu : y ajouter de vrais meubles demande de toucher à la simulation (`sim/10-donnees.js`), donc de revoir rondes et tests.
