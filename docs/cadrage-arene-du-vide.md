# Cadrage — « Arène du Vide » (`arene-du-vide`)

Jeu de tir à la première personne dans l'espace, nerveux et réactif, jusqu'à 8 joueurs en temps réel, avec des robots aux places libres. Demande du propriétaire du 18 décembre 2026 (dictée) : « un jeu très très complet, un jeu de tir », « très dynamique », inspiré de la mécanique des arènes de tir des années 2000, dans l'espace, avec des sauts, des téléporteurs partout, très détaillé, jusqu'à 8 joueurs, des robots s'il n'y a pas de joueurs, plusieurs modes (seul, 2 contre 2, 4 contre 4, 2, 3 ou 4 joueurs contre des robots), et une réapparition qui ramène tout de suite au combat.

Seule la mécanique du genre est reprise : aucun nom, carte, arme, personnage, son, annonce ni look d'un jeu existant (règle du site). Les annonces sont écrites avec nos propres mots, jamais traduites d'une échelle d'annonces connue.

Toute IA qui touche à `games/arene-du-vide/`, `sources/arene-du-vide/` ou `scripts/tester-arene-du-vide.mjs` lit ce document et `docs/cadrage-temps-reel.md`, section 28. On ne modifie jamais `games/arene-du-vide/index.html` ni `game.json` à la main : `node sources/arene-du-vide/assembler.mjs`, puis `node scripts/tests-jeux.mjs arene-du-vide`.

## 1. Décisions du propriétaire (18 décembre 2026, listes à cocher)

| Sujet | Choix |
| --- | --- |
| Réactivité | Chaque appareil déplace son pilote sans attendre ; le tireur a raison (on voit les autres avec 0,1 à 0,2 s de retard). Triche possible, acceptée. |
| Règles | Chacun pour soi, Par équipes, Capture du drapeau, Zones à tenir. |
| Arme | Une seule arme à deux tirs : un rayon instantané et une boule d'énergie qui rebondit. Bonus à ramasser : dégâts doublés, bouclier, vitesse, invisibilité. |
| Arènes | 6 lieux très différents (forge, station, temple, glace, épave, géante), tremplins et téléporteurs ; gravité faible dans le temple et l'épave. |
| Déplacements | Saut et double saut, ni esquive ni glissade. |
| Âge et ton | 13 ans et plus, pilotes en combinaison, aucun sang ; jaquette sans gore ; « Conseillé dès 13 ans » sur l'écran titre. |
| Téléphone | Tenu droit ou couché (couché conseillé), sans dérogation. |
| Solo | 20 défis (60 étoiles) et une partie libre où l'on règle tout. |
| Durée | Chacun pour soi : 5 min ou 20 éliminations ; équipes : 5 min ou 40 ; drapeau : 7 min ou 3 captures ; zones : 7 min ou 300 points. |
| Équipes entre amis | « Changer d'équipe » pendant les 10 premières secondes, les robots s'équilibrent seuls ; en partie rapide, répartition automatique. |
| Robots | Pseudo inventé, révélés seulement au bilan. |
| Partie rapide | « Chacun pour soi à 8 » déjà choisi ; on peut prendre un autre format avant de chercher. |
| Annonces | Texte en grand dans les 5 langues, avec un son créé pour le jeu. |
| Titre | Arène du Vide (Void Arena, Arena del Vacío, Arena do Vácuo, Arena der Leere). |
| Serveur commun | S'il ne suffit pas : arrêt et message au propriétaire, sans y toucher. Il a suffi : le moteur, le lanceur et le Worker ne changent pas. |
| Fusion | Seulement sur accord écrit du propriétaire. |

## 2. Choix de Claude (à relire)

- **Le joueur est maître de son corps.** L'appareil déplace son pilote à chaque image avec la même fonction physique que la simulation (`O.mouvoir`, gravité, marches, rampes, tremplins, portails) et envoie sa position 10 fois par seconde, 20 depuis la version 2 (section 8) (ordre BOUGER, en centimètres, avec la vitesse et l'état du saut). La simulation la vérifie : vitesse plausible (34 m/s, tremplins compris), pas de traversée de mur, portail franchi par un compteur ; elle rogne ce qui ne va pas. Si l'appareil reste plus de 0,35 s à plus de 0,5 m de la position acceptée (et que rien n'a été accepté depuis 30 ticks), il se recale.
- **Le tireur a raison.** Le rayon touche ce que le tireur a vu toucher : l'ordre RAYON donne la cible, le point touché et le tick affiché par l'appareil. La simulation garde les positions des 30 derniers ticks (1,5 s) et juge le coup à ce tick-là : cadence, portée, cible vivante et sans bouclier d'apparition, point touché à moins de 3 m du pilote, tireur près de sa position connue. La boule d'énergie est un vrai projectile de la simulation, qui rebondit sur les blocs (3 rebonds) et explose en zone.
- **Les coups sont réglés dans `pas()`, tous ensemble** : deux pilotes peuvent s'éliminer au même instant, et le camp 0 n'est pas avantagé par l'ordre d'application des ordres.
- **Tick de 50 ms**, délai d'entrée d'un tick (`reglages: { tickMs: 50, delaiEntree: 1 }`) : le pilote du joueur n'attend jamais la simulation. Les autres pilotes : dernière position reçue prolongée par leur vitesse pour un vrai joueur, entre les deux derniers ticks pour un robot, puis lissée.
- **Réapparition** au point le plus sûr 1,2 s après l'élimination, avec 2 s de bouclier (perdu au premier tir). Une chute dans le vide compte pour le dernier tireur (4,5 s au plus avant).
- **Les équipes sont dans l'état** (`eq`), pas seulement dans le mode : le changement d'équipe et l'équilibrage des robots sont libres. Le bouton n'existe qu'entre amis (partie privée ou créée avec au moins 2 vrais joueurs), pendant 10 s ; jamais contre des robots imposés.
- **Duel du robot de contrôle** : la configuration `{ ligne: 1, ctl: [a, b] }`, sans mode, donne un 1 contre 1 court (2 min, 5 éliminations) sur une arène tirée de la graine, puis 1 min de mort subite au plus ; jamais d'égalité. Apparitions symétriques, pour l'équité.
- **Robots** dans `pas()` (`bot()` renvoie une liste vide) : carte de navigation symétrique propre à chaque arène, même tick de perception pour tous, ordre alterné d'un tick à l'autre ; précision, réaction, sauts, esquives et choix des cibles selon le niveau 1 à 3 ; ils vont au drapeau et aux zones selon la règle. Dans les défis 1 à 5 (`doux`), les adversaires de niveau 1 sont des débutants (`NIV_DEBUTANT`).
- **Pseudos** : la recherche demande `noms: 1` (pseudos du profil, `docs/cadrage-temps-reel.md`, section 26) ; les robots portent un pseudo inventé et ne sont révélés qu'au bilan.
- **Rendu** : moteur WebGL2 dérivé de celui du Dernier Sas (`rendu/gl.js`) : lumière calculée en chaque point, matières en relief, ombres, rendu HDR avec halo et anticrénelage, particules et traceurs, vue de l'arme à la première personne ; trois niveaux de qualité qui baissent seuls sur un appareil lent. Les 6 arènes sont bâties par le code (blocs de jeu) et habillées d'un décor détaillé sans collision (poutres, tuyaux, néons, garde-corps, caisses, planètes et nébuleuses), contrôlé par `outils/controle-decor.mjs` : rien du décor ne gêne un pilote.
- **Derrière les menus**, huit robots s'affrontent pour de vrai dans une arène (`jeu/85-demo.js`), caméra de dos qui change de pilote toutes les 9 s.
- **Leçons animées** (`jeu/65-lecons.js`) au premier passage des défis 1 à 7 : 3 étapes au plus (bouger, tirer, sauter ; boule ; gravité ; portail et tremplin ; équipe ; zone ; drapeau), dessins différents au doigt et au clavier, un toucher les ferme. Les leçons vues sont gardées dans la sauvegarde.
- **Étoiles d'un défi** : 1 pour la victoire, puis deux objectifs lus sur le pilote du joueur à la fin (morts au plus n, éliminations, coups à la tête, boules, série, captures, zones, victoire avant n secondes) ; le bilan les coche un à un.
- **Vitrine** (`jeu/87-vitrine.js`) : l'affiche (`JEL_AFFICHE`) montre un pilote de trois quarts qui tire depuis une passerelle de la forge, la planète orange derrière lui, exposition relevée à 1,05 (0,9 en partie) ; les images du jeu (`JEL_APERCU`) rejouent d'avance les défis 1, 16 et 17 avec des robots, reprennent la partie au meilleur moment (un adversaire en vue à 6-16 m) et la figent, le rayon en boucle.

## 3. Le jeu

- **Modes en ligne** (l'ordre compte pour le testeur) : `cps8` (chacun pour soi à 8, mode par défaut, lancé par « Lancer avec n joueurs »), `cps4`, puis 2 contre 2 (`e2elim`, `e2drap`, `e2zone`), 4 contre 4 (`e4…`), 2, 3 ou 4 joueurs contre des robots (`r2…`, `r3…`, `r4…`). 6 arènes déclarées comme cartes, plus « au hasard » ; niveau des robots 1 à 3.
- **Écran en ligne** sur une seule page : format, règle, arène, difficulté ; « Partie rapide », « Créer une partie privée » (code aussitôt affiché), « Créer une partie ouverte », « Rejoindre une partie », « Rejoindre avec un code » (pavé de touches), « Jouer contre des robots » ; salle d'attente avec les pseudos du profil. Après le match : bilan qui révèle les robots, puis « Rejouer » (même code en partie privée ou créée, nouvelle recherche en partie rapide).
- **Seul** : 20 défis de plus en plus durs (boule, gravité faible, portails, équipes, zones, drapeau, mêlées à 4, 6 et 8, duels) et une partie libre où l'on règle tout (format, règle, arène, robots, durée).
- **Commandes** : ordinateur, pointeur verrouillé, ZQSD ou WASD et flèches, Espace pour sauter, clic gauche rayon, clic droit boule, Tab pour le tableau ; téléphone, manette à gauche, glisser à droite pour viser, boutons Rayon, Boule et Saut, aide à la visée légère.
- **Règles du site** : `JEL_NIVEAUX` = 20, sauvegarde (défi atteint, étoiles, leçons vues, réglages), `FMG.reportEnd` à chaque fin de défi, `FMG.reportComplete` quand les 20 défis sont gagnés (60 étoiles), décor sur toute la largeur d'un ordinateur.

## 4. Architecture

- `sources/arene-du-vide/` : `gabarit.html`, `sim/` (bloc `jel-sim` : base et réglages, physique, arènes, navigation, partie, robots, défis, ordres d'essai), `rendu/gl.js` (moteur WebGL2), `jeu/` (son, scène, décor, commandes, partie vue de l'appareil, menus, leçons, démonstration, vitrine, démarrage), `textes/{fr,en,es,pt,de}.json` (textes du jeu et de la fiche), `outils/`, `assembler.mjs`.
- L'assembleur concatène les fichiers de `sim/` dans `jel-sim` et ceux de `jeu/` (dans l'ordre des noms) dans une seule fonction, recopie le moteur `jel-tr`, la sauvegarde et les textes, écrit `games/arene-du-vide/index.html` et `game.json`, et refuse toute adresse Internet dans le contenu.
- Test dédié `scripts/tester-arene-du-vide.mjs`, inscrit au registre `scripts/tests-jeux.json` (jamais dans `validate.yml`) : arènes (navigation connexe, portails et tremplins qui aboutissent, apparitions sûres et symétriques, drapeaux et zones atteignables), physique (saut, aucun mur traversé, BOUGER rogné), positions et tirs (vraisemblance, tireur a raison, éliminations simultanées), drapeau, zones, équipes, défis gagnables, textes des 5 langues.
- Outils de travail (hors des contrôles) : `ouvrir.mjs` (jeu dans le lanceur, captures), `vues.mjs` (photos des arènes), `arenes.mjs` et `controle-arenes.mjs`, `controle-decor.mjs`, `equilibre.mjs`, `essai-reseau.mjs` (8 appareils avec le vrai code du client, 0, 150 et 400 ms), `perf.mjs`, `demo.mjs`, `lecons.mjs`, `mesurer-defis.mjs` (robot de niveau 1, 2, 3 à la place du joueur), `affiche.mjs` (affiche et ses mesures).

## 5. Mesures

Mesures du 19 décembre 2026 (`tester-temps-reel.mjs arene-du-vide`, PC du propriétaire) :

- **Calcul** : 0,05 ms par tick à 4 pilotes, 0,10 ms à 8 (0,14 ms au plus, zones à 8) ; instantané de 4 à 9 Ko ; déterminisme vérifié sur 8 580 ticks (rejeu et reprise depuis un instantané identiques).
- **Robots** : difficile contre facile 100 %, moyen contre facile 100 %, difficile contre moyen 79 % (duels de 2 min) ; équité des camps : le camp 0 gagne 19 parties sur 40 entre deux robots moyens.
- **Matchs entre robots** : les 17 modes vont jusqu'au bout (97 à 423 s), presque tous à la limite de points.
- **Réseau** : relais à huit sans écart (mêmes hachages sur les 8 appareils et le serveur) ; partie rapide lancée à 2 et à 3, groupe complet de 4 et de 8, départ et retour d'un joueur, secours du pair-à-pair vers le relais. Essai à 8 appareils relayés par `wrangler dev` avec le vrai code du client (`outils/essai-reseau.mjs`, 19 décembre 2026) à 0, 150 et 400 ms : aucun écart, aucune connexion fermée, 73 messages au plus par fenêtre de 10 s (limite 150) ; rayons visés qui touchent 76 %, 67 % et 47 %.
- **Images par seconde** (défi 20, 8 pilotes, Edge avec la carte graphique du PC) : 56 images par seconde (médiane 17,8 ms, 99 % sous 19 ms) en 1 366 × 768 comme en 390 × 844, au rythme de l'écran ; **non mesuré sur un vrai téléphone**.
- **Poids** : 618 Ko pour `index.html` ; jaquette 28 Ko, images du jeu 27 à 39 Ko. Version 2 : section 8.

### Courbe des défis (`outils/mesurer-defis.mjs`, robot à la place du joueur)

| Défis | Visé | Mesuré (18 et 19 décembre 2026, 16 à 24 graines) |
| --- | --- | --- |
| 1 à 7 | niveau 1 : 60 % au moins | 56 à 100 % |
| 8 à 12 | niveau 1 : 30 % ; niveau 2 : 70 % | défi 8 : 25 % et 100 % ; les autres dans la courbe |
| 13 à 17 | niveau 2 : 40 % ; niveau 3 : 75 % | défi 13 : 38 % et 69 % ; les autres dans la courbe |
| 18 à 20 | niveau 2 : 10 % ; niveau 3 : 40 % | défi 18 : 17 % et 63 % ; défi 19 : 25 % au niveau 3 (sous la cible : duel contre le meilleur robot, gardé ainsi) ; défi 20 : 8 % et 58 % |

Un robot n'est pas un joueur : la difficulté réelle se juge en jouant.

## 6. Contrôles

`node scripts/tests-jeux.mjs arene-du-vide` (test dédié, réassemblage comparé), `node scripts/tester-temps-reel.mjs arene-du-vide` (complet, `--wrangler`, `--navigateur` dont le test 9, partie privée par code), `validate-games.mjs --jouer`, `tester-sauvegarde.mjs`, `check-i18n.js` (Edge), `regles-seo.mjs`, `verifier-seo.mjs`, `controle-taxonomie.mjs`.

## 7. Reste pour le propriétaire

- Accord écrit pour fusionner ; le Worker se redéploie seul à la fusion.
- Essai sur de vrais téléphones et ordinateurs : réactivité ressentie, fluidité à 8, commandes tactiles, sensibilité de la visée.
- Budget du relais : un match à 8 relayé coûte cher en durée de Durable Object ; un seul lien direct qui échoue fait passer tout le match par le relais.
- Équilibrage, en jouant : dégâts, cadence, durée des matchs, force des robots (`R` de `sim/00-base.js`, `NIV` de `sim/50-robots.js`, `DEFIS` de `sim/60-defis.js`).

## 8. Version 2 : réactivité et graphismes (23 décembre 2026)

Demande du propriétaire : « améliorer le jeu graphiquement et en termes de réactivité », décisions laissées à Claude. **La simulation (`sim/`) ne change pas** : son empreinte entre dans la version du Worker, et un appareil à jour joue toujours avec un appareil resté en version 1. Seuls `jeu/`, `rendu/gl.js` et `outils/` changent ; moteur `jel-tr`, lanceur et Worker inchangés. `version` 2.

### Réactivité

- **Position envoyée 20 fois par seconde** au lieu de 10 (`PRED.envoi`, `jeu/50-partie.js`) : en pair-à-pair, les autres appareils reçoivent une position à chaque tick. En relais, le lanceur commun groupait les ordres toutes les 100 ms : les positions arrivaient par deux, aucune n'était perdue (82 messages au plus par fenêtre de 10 s ; 73 en version 1). Depuis le même jour, elles partent une par une, comme en pair-à-pair (`docs/cadrage-temps-reel.md`, section 31).
- **Autres pilotes sans retard ni saut** (`majAutres`) : on dessine la cible (dernière position reçue prolongée par la vitesse pour un vrai joueur, 0,15 s au plus ; entre les deux derniers ticks pour un robot) plus un écart qui s'efface en 80 ms (`EFFACE`). À chaque nouvelle position, l'écart absorbe le saut, puis le pilote rejoint la vraie position sans à-coup ; la vitesse de marche n'est pas comptée l'image du saut. Au-delà de 3,5 m (portail, réapparition), recalage net avec l'effet du portail. Même chose pour l'angle de visée.
- **Saut gardé 0,14 s** (un appui juste avant de toucher le sol fait sauter à l'atterrissage) et **saut de bord** de 0,1 s (on saute encore juste après avoir quitté une plateforme, sans tremplin ni portail).
- **Tir gardé 160 ms** (`APPUI_GARDE`, `jeu/40-commandes.js`) : un clic, une touche ou un toucher trop bref entre deux images, ou pendant le temps de recharge, part dès que l'arme est prête. Le clic droit et F (ou E) font pareil pour la boule.
- **Souris brute** : le pointeur verrouillé demande `unadjustedMovement` (sans l'accélération de Windows), avec repli sur le verrouillage simple si le navigateur le refuse.
- **Coup sur un pilote protégé** : étincelles bleues sur son bouclier, ni marque de touche ni son (la simulation ne compte pas ce coup) ; un vrai coup fait **clignoter le pilote touché** 0,12 s.
- **Sensation de vitesse** : champ de vision élargi un instant au portail (9°), au tremplin (7°) et au double saut (3°), et jusqu'à 8° quand on va plus vite que la course (bonus de vitesse, chute, tremplin).

### Graphismes

- **Panneaux** : deux matières de plus dans `rendu/gl.js`, `coque` (épave) et `dalle` (métal et acier de la forge et de la station). Le sol est découpé en dalles de 1,6 m, les murs en panneaux de 2,4 × 1,2 m : joint sombre lissé, liseré clair, teinte propre à chaque panneau, rivets aux coins, qui s'effacent au loin ; aussi en qualité basse. Le métal de la station n'a plus de relief en « nuages ».
- **Pilotes** : liseré de lumière sur leur contour (`ANIME`), mieux détachés du décor.
- **Effets** : rayon avec une traînée large qui s'attarde et des étincelles en spirale ; éclair et braises aux impacts ; explosion de la boule avec onde de choc ; la boule laisse une traînée et éclaire le décor (4 lumières de boules au plus, à moins de 45 m) ; colonne de lumière quand un autre pilote réapparaît (à plus de 4 m de la caméra).
- **Zones** : la colonne d'une zone n'est plus dessinée quand on est dans la zone ou à son bord, puis s'efface sur 2,5 m (en version 1, se tenir au bord montrait un mur blanc sur la moitié de l'écran).
- **Épave** plus lisible (lumière ambiante relevée) ; en qualité basse, léger contraste et vignette.
- **Qualité qui baisse d'abord la définition** (`QUALITE` de `jeu/20-scene.js`) : mesure par fenêtres de 90 images (les 5 plus lentes écartées). Plus de 26 ms en moyenne : l'image est rendue 10 % plus petite (jusqu'à 60 %), et ce n'est qu'au bout qu'on passe au niveau de qualité du dessous. Trois fenêtres de suite sous 18,5 ms : 10 % de plus, sans dépasser un cran déjà trouvé trop lent. Un écran bloqué à 30 images par seconde est reconnu (pas de descente pour rien). Sur un écran tactile, l'image part à 1 million de pixels au plus. Changer la qualité dans les options repart de la pleine définition.

### Mesures (23 décembre 2026, PC du propriétaire, Intel Iris Xe)

- **Temps de travail par image** (`outils/mesure.mjs`, image du jeu 2, 1 366 × 768, synchronisation de l'écran coupée, `gl.finish()` dans la boucle, mesures alternées avec la version 1) : qualité 2, 14,4 à 15,8 ms (version 1 : 14,4 à 15,9) ; qualité 1, 12,0 à 13,0 ms ; qualité 0, 6,2 à 7,3 ms. Aucun surcoût mesurable des panneaux et des effets. **Non mesuré sur un vrai téléphone.**
- **Réseau** (`outils/essai-reseau.mjs`, 8 appareils relayés par `wrangler dev`, positions toutes les 50 ms, 0, 150 et 400 ms, gigue de 40 %) : aucun écart de hachage, aucune connexion fermée, 82 messages au plus par fenêtre de 10 s ; rayons visés qui touchent 78 %, 69 % et 47 % (version 1 : 76 %, 67 % et 47 %), écart à la cible de 0,5 m pour 90 % des rayons, tick affiché en retard de 3, 10 et 22 ticks (médiane). Les refus viennent surtout d'un tireur ou d'une cible déjà éliminés entre-temps et des pilotes protégés (l'essai vise aussi les pilotes protégés ; le jeu ne les compte plus comme touchés). Ordres BOUGER refusés seulement autour d'une réapparition.
- **Attention aux mesures sur une machine chargée** : quand le PC est occupé par autre chose, les ticks de l'essai prennent du retard (« cadence des ticks » sous 1, jusqu'à 0,29 ici), le tick affiché dépasse les 30 ticks gardés et la part des rayons qui touchent s'effondre (13 à 71 % selon la charge), quelle que soit la version. Seuls les passages à cadence 1,00 se comparent.
- **Autres pilotes dans deux vrais navigateurs** (partie privée par code avec `wrangler dev`, Edge, 27 images par seconde ; l'un court, saute, s'arrête, se fige 1,5 s en courant, l'autre note à chaque image ce qu'il dessine grâce à `ADV_TEST.autres()`) : valeurs toujours finies, aucune erreur ; à l'arrêt, écart et différence avec la simulation à 0 ; figé, le pilote s'arrête après les 0,15 s de prolongement (6 mm de dérive) ; plus grand pas d'une image à l'autre 0,45 m à la reprise. Repli du verrouillage du pointeur essayé : options refusées (promesse rejetée) ou erreur levée → verrouillage simple ; rien de renvoyé → une seule demande.
- **Poids** : 632 Ko pour `index.html` ; jaquette 31 Ko (luminosité 52, contraste 47) et images du jeu de 29 à 46 Ko, refaites.

### Outils

- `outils/mesure.mjs` : temps de travail par image dans Edge visible (`--qualite`, `--l --h`, `--telephone`, `--apercu n` ou `--defi n`, `--secondes`, `--cpu`, `--page <fichier>` pour comparer avec une autre version).
- `outils/essai-reseau.mjs --envoi <ms>` : intervalle d'envoi des positions (50 par défaut, comme le jeu) ; `--ancien` : groupe les ordres comme avant le 23 décembre 2026 (toutes les 100 ms). L'essai donne aussi le délai entre l'ordre et son arrivée dans la simulation.
- `window.ADV_QUALITE` (lu seulement avec `JEL_DEBUG`, posé par `vues.mjs` et `mesure.mjs`) : impose un niveau de qualité et coupe la baisse automatique ; `ADV_TEST.qualite()` donne le niveau, l'échelle et le rendu logiciel ; `ADV_TEST.autres()` donne, pour chaque pilote, la position dessinée, la position visée, l'écart qui s'efface et la position de la simulation.

### Pour plus tard (pas fait)

- Envoi plus rapide des ordres en relais : fait le 23 décembre 2026 pour tous les jeux d'action (`docs/cadrage-temps-reel.md`, section 31).
- Reste pour le propriétaire : essai sur de vrais téléphones et ordinateurs (souris brute, sensation du champ de vision, fluidité à 8), accord écrit pour fusionner.

## 9. Version 3 : arènes intérieures, sons, impacts, parties de 3 minutes, cinématique (23 décembre 2026)

Demande du propriétaire : des sons de tir moins basiques, un signe clair quand on touche quelqu'un, une quinzaine d'arènes intérieures très variées (principes des arènes de tir des années 2000, rien de copié), des parties de 3 minutes par défaut, une cinématique d'ouverture. Ses choix (listes à cocher) sont dans la mémoire du chantier et repris ci-dessous au fil des parties.

### 9.1 Table des arènes de la version 3 (figée : l'ordre des fichiers donne l'index de `NOMS_ARENES`, qui ne change plus une fois publié)

Fichiers : `sim/21-NN-<id>.js` (plan, après `20-arenes.js`) et `jeu/27-NN-<id>.js` (ambiance n° `AMBIANCES[index]`, décor `DECORS.<id>`, décor qui défile `MOUVANTS[n]`). Règles : chacun pour soi et équipes partout ; zones si l'arène a des zones ; drapeau seulement sur les arènes à deux bases (et les 6 anciennes). Une règle impossible sur l'arène tirée : la simulation en prend une autre, d'après la graine.

| Index | NN | Arène | Thème | Plan (archétype) | Éléments | Taille | Drapeau | Défilement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 6 | 01 | laboratoire | laboratoire scellé | atrium à galerie et ailes | acide, ascenseurs, portes | moyenne-grande | non | — |
| 7 | 02 | bastion | base militaire | deux bases et une cour centrale | portes, ascenseurs | grande | oui | — |
| 8 | 03 | caserne | base militaire | longue épine (couloir) et salles de part et d'autre, trois niveaux | portes | moyenne | non | — |
| 9 | 04 | fonderie | fonderie | fosse de lave centrale, passerelles de ponts roulants, anneau autour | lave | grande | non | — |
| 10 | 05 | mine | mine | puits vertical, niveaux en couronne | ascenseurs | moyenne | non | — |
| 11 | 06 | usine | usine | grande halle en grille de machines, deux étages | portes | moyenne | non | — |
| 12 | 07 | reacteur | centrale | anneau autour du cœur, rayons vers le centre | plasma, ascenseurs | grande | non | — |
| 13 | 08 | crypte | ruines | nef à piliers et dédale de caveaux bas | aucun | moyenne | non | — |
| 14 | 09 | sanctuaire | temple sombre | pyramide à terrasses, cours en contrebas | lave | moyenne | non | — |
| 15 | 10 | catacombes | ruines | réseau de galeries, ossuaires sur plusieurs hauteurs, égouts | acide | moyenne | non | — |
| 16 | 11 | citadelle | forteresse en ruine | deux donjons et une grande salle au-dessus d'un fossé | lave (fossé) | grande | oui | — |
| 17 | 12 | serre | serre | grande nef vitrée, terrasses et passerelles | aucun | moyenne-grande | non | — |
| 18 | 13 | vaisseau | vaisseau en vol | épine de la proue à la poupe, passerelles de coque en gravité faible | portes | grande | oui | 2 (étoiles qui filent) |
| 19 | 14 | train | train lancé | wagons en ligne, toits et intérieurs, bases aux deux bouts | aucun | grande | oui | 1 (paysage qui défile) |
| 20 | 15 | chute | astéroïde qui tombe | station creusée dans l'astéroïde, cratères ouverts | gravité faible | moyenne-grande | non | 3 (planète qui grossit, entrée en feu à la dernière minute) |

### 9.2 Simulation : éléments, règles par arène, parties de 3 minutes

- **La simulation change** (`sim/`) : son empreinte entre dans la version du Worker, qui se redéploie à la fusion (`multijoueur.yml`). Un appareil qui a gardé la version 2 voit sa recherche refusée par le Worker (« Simulation différente ») et joue contre des robots ; la version 3 arrive quand le lanceur relit le jeu (`version` 3).
- **Éléments** (`sim/20-arenes.js`, `sim/40-partie.js`) : ascenseurs (plateau qui monte quand un pilote s'y tient), portes automatiques (ouvertes à l'approche d'un pilote, état dans `etat.po`), zones dangereuses (lave, acide, plasma : dégâts à chaque pas, armure ignorée, élimination comptée « danger »). Les robots les connaissent : liens « ascenseur » dans leur carte, portes traversées, zones dangereuses évitées.
- **Règles par arène** : chacun pour soi et équipes partout ; zones dans toute arène qui a des zones ; drapeau seulement dans les arènes à deux bases (les 6 premières, bastion, citadelle, vaisseau, train). Une règle impossible sur l'arène demandée : la simulation prend une arène qui l'a, tirée de la graine (`areneAutorisee`), la même sur tous les appareils. Le choix de l'arène ne montre que les arènes de la règle choisie.
- **Parties de 3 minutes** (décision du propriétaire) : en ligne, toutes les règles durent 3 minutes, avec une limite de 12 éliminations (chacun pour soi), 25 (équipes), 2 captures (drapeau) ou 150 points (zones) ; prolongation inchangée. La partie libre reste réglable. Les défis 1 à 20 gardent leurs durées.
- **Carte des robots plus rapide à bâtir** (`sim/30-nav.js`) : un essai de lien s'arrête dès que le corps posé, coincé contre un mur, retrouve exactement le même état d'un pas à l'autre (point fixe de la physique) ; même carte au bit près sur les 21 arènes (empreinte comparée), un quart de calcul en moins dans les arènes fermées. La carte est bâtie une fois par arène et par appareil. D'un coup, elle prend de 0,2 à 2,4 s selon l'arène sous Node sur le PC du propriétaire (machine chargée), la caserne la plus longue (0,4 à 0,7 s pour les arènes de la version 1) ; dans Edge au processeur ralenti 4 et 6 fois (téléphone lent), 3,3 et 5,7 s pour la caserne, 2,4 et 3,7 s pour la mine. Pour que l'écran ne se fige pas :
  - le jeu la bâtit **par morceaux dans les menus**, salle d'attente comprise (`jeu/84-cartes.js`, `navPreparer` de `sim/30-nav.js`, 3 ms par image) : d'abord les arènes choisies (en ligne, partie libre, prochain défi), puis les autres dans l'ordre ; ces images-là ne comptent pas dans la qualité automatique ;
  - la démonstration derrière les menus ne prend qu'une arène déjà prête, et l'arène qu'elle quitte, comme celle d'un match fini, est libérée de la mémoire graphique (20 000 à 45 000 triangles par arène) quand rien d'autre ne s'en sert ;
  - une arène pas encore prête au début d'un match est finie d'un coup pendant le compte à rebours, puis les ticks manqués sont rattrapés.
  La carte bâtie par morceaux est la même que d'un coup (empreinte des 21 arènes comparée, contrôle dans `scripts/tester-arene-du-vide.mjs`). Écran titre dans Edge ralenti 4 et 6 fois, dès l'ouverture : plus long gel de 4,2 et 5,4 s avant ; après, 0,8 et 1,5 s à l'ouverture (mise en route du moteur et de l'arène de fond, déjà là avant), puis 0,5 et 0,8 s quand la démonstration démarre. Le plus long morceau de préparation dure 50 et 131 ms (début de la caserne), les autres moins de 65 ms ; les 21 arènes de la simulation se bâtissent en 24 et 62 ms. Mémoire graphique : 4 arènes au plus pendant un essai qui enchaîne démonstrations, défis dans deux arènes, retour dans la première et « Revoir » (`ADV_TEST.arenes3d`), aucune arène libérée alors qu'elle servait.
  Ce qui reste : sur un téléphone lent, peu d'arènes sont prêtes au début (4 à 8 après 30 s à ×4 et ×6) ; « Au hasard » ou un match lancé tout de suite tombe souvent sur une arène pas encore prête, dont la carte est finie d'un coup pendant le compte à rebours, comme avant. À la première ouverture, la cinématique bâtit la station, ses modèles, sa carte et le match de robots en fond avant sa première image : 0,2 s sur le PC, 1,3 et 2,2 s à ×4 et ×6. L'ouverture de la page est retardée d'autant, mais le film n'est jamais interrompu. Le serveur (Duel) bâtit aussi la carte, d'un coup, au début d'une partie relayée : le même calcul, loin de la limite de 30 s par message (`docs/couts-temps-reel.md`).

### 9.3 Arènes

- 15 arènes intérieures de plus (21 en tout), table 9.1. Chacune : plan symétrique (les deux camps à égalité, carte des robots comprise), 8 à 16 apparitions, 13 objets environ, 2 à 4 zones, ambiance et décor propres, vignette du choix (`vignettes/<id>.webp`, `outils/vignettes.mjs`). Inspirées des principes des arènes de tir des années 2000 (boucles, hauteurs, lignes de vue coupées, raccourcis par portail ou tremplin), sans rien en reprendre.
- Trois arènes qui bougent (le sol de la simulation ne bouge jamais : c'est le décor qui défile, `MOUVANTS[n]`) : le **croiseur en route** (étoiles qui filent, passerelles de coque en gravité faible), le **train du désert** (paysage qui défile sous les toits), l'**astéroïde en chute** (la planète grossit au fil du match, à mesure du temps ou du meilleur score ; entrée dans l'atmosphère, ciel en feu et braises pendant la dernière minute ; foreuses qui tournent).
- **Contrôles de chaque arène** : `outils/arenes.mjs <id>` (tout est joignable, drapeaux ramenés sans portail, symétrie), `outils/controle-decor.mjs <id>` (aucun triangle du décor dans la colonne d'un point de navigation, d'un tremplin, d'une apparition ou d'un objet), `outils/vues.mjs <id>` (photos), `outils/equilibre.mjs` (matchs entre robots : durée, score, chutes dans le vide, morts dans une zone dangereuse, montées en ascenseur). Aucune chute dans le vide entre robots dans les arènes fermées ; le contrôle a trouvé un trou sous les portes de l'astéroïde (sol prolongé).
- Fabriquées en partie par des agents, deux arènes chacun, d'après une consigne commune (table, règles, contrôles) ; chaque arène a été revue sur photos puis recontrôlée avant d'entrer.

### 9.4 Sons et marque du viseur

- **Sons** (`outils/sons.mjs`, `sons/*.mp3`, `jeu/10-son.js`) : échantillons Kenney CC0 (packs « Sci-Fi Sounds », « Impact Sounds », « Digital Audio », bibliothèque locale) coupés, en mono 32 kHz, MP3 48 kbit/s (13 sons, 36 Ko), recopiés en base64 par l'assembleur (bloc `av-sons`). Le jeu y superpose une basse et un écho de salle calculés, et place les sons du monde à gauche ou à droite. Refaits : rayon (proche et lointain), boule, rebond, touche, tir à la tête, élimination, désintégration, explosion, portes. Les sons de déplacement ne changent pas. Sans échantillon (décodage refusé), chaque son garde sa version calculée.
- **Marque du viseur** (`marquer`, `jeu/50-partie.js`) : à chaque touche, une marque autour du viseur, plus grande à chaque touche rapprochée (jusqu'à 5) ; rouge sur un tir à la tête ; grande et dorée sur une élimination. Petite vibration du téléphone à la touche.

### 9.5 Choix de l'arène et défis

- **Choix de l'arène** en vignettes (bande de deux rangées qui défile de côté), « Au hasard » en premier, filtré par la règle choisie ; en ligne, en partie libre et en partie privée.
- **35 défis** (105 étoiles) : les 20 premiers ne changent pas ; un défi par nouvelle arène (21 à 35, de « Bassin d'acide » à « Dernière chute »), de plus en plus durs, chacun avec sa règle et ses deux objectifs. `niveaux` 35, `etoiles` 105.

### 9.6 Cinématique d'ouverture

- 36 s, dessinée par le moteur du jeu, sans fichier vidéo ni texte sauf le titre à la fin (`jeu/86-cinematique.js`) : une fusée traverse un champ d'astéroïdes vers la station où le tournoi a commencé, se met en vol stationnaire devant le hangar et éjecte son pilote, qui file dans le portail et surgit dans le hall : rayons, boule, tremplin, double saut, élimination au ralenti, réapparition ; la caméra s'élève et le titre apparaît. De vrais robots se battent en fond (la simulation du jeu sur l'appareil). Musique (section 10) et sons du jeu.
- Jouée d'elle-même à la première ouverture (sauf robots, affiche, images du jeu, mouvements réduits), puis par le bouton « Revoir » de l'écran titre ; « Passer », Échap, Entrée ou Espace la coupent.
- Un téléphone garde le son muet tant qu'on n'a pas touché l'écran : à la première ouverture, la première image attend un toucher (gros bouton sans texte), puis le film part avec le son (`CINE_ATTENDRE_SON`). Avec `false`, le film partirait aussitôt et le son le rejoindrait au premier toucher.

### 9.7 Corrigé au passage

- **Propulseurs de la géante gazeuse** (version 2) : le décor appelait une fonction `propulseurs` qui portait le même nom que l'effet du double saut, déclaré plus loin dans la même portée ; la seconde remplaçait la première sans erreur. Renommée `propulseursSous`, comme `boucheCine`, `toucheCine` et `cheminCine` de la cinématique. Le test dédié refuse désormais tout nom déclaré deux fois dans `jel-sim` et dans le jeu (section 10).

### 9.8 Mesures (23 et 24 décembre 2026, PC du propriétaire)

- **Durée des matchs entre robots** (`outils/equilibre.mjs <niveau> 2 cps8,e4elim,e4zone,e4drap`, 8 robots du même niveau, 2 matchs par arène sur les 21 arènes, limites de la section 9.2 ; la serre et le croiseur, mesurés après les autres, entrent dans les mêmes fourchettes) : presque tous finissent à la limite avant les 3 minutes.

  | Règle (à 8) | Robots faciles | Robots moyens | Robots difficiles |
  | --- | --- | --- | --- |
  | Chacun pour soi (12) | 1,5 à 3,0 min, 2,3 en moyenne | 1,4 à 2,5 min | 0,7 à 1,5 min, 1,1 en moyenne |
  | Équipes (25) | 0,9 à 2,8 min, 1,8 en moyenne | 1,1 à 2,2 min | 0,6 à 1,7 min, 1,0 en moyenne |
  | Zones (150) | 1,6 à 2,3 min, 1,9 en moyenne | 1,5 à 2,2 min | 1,5 à 2,5 min, 2,0 en moyenne |
  | Drapeau (2) | 0,7 à 2,6 min | — | 0,6 à 3,5 min (4 arènes sur 10 vont au temps) |

  Les robots éliminent plus vite que des joueurs qui débutent ; entre vrais joueurs, les matchs dureront plus longtemps. Si les matchs en ligne s'avèrent trop courts, relever les limites (par exemple 20 éliminations chacun pour soi, 40 en équipes, 250 points de zones) ferait du temps la fin habituelle : décision du propriétaire, non faite.
- **Chutes dans le vide** entre robots (un match chacun pour soi à 8 par arène) : aucune dans les 14 arènes fermées ; le train (toits des wagons) et les arènes ouvertes de la version 1 en gardent (bords du vide, voulus).
- **Défi 31** (siège de la citadelle) : un robot difficile à la place du joueur perdait les 10 essais du test (deux robots difficiles en face, un seul allié difficile). Entre robots de même niveau, la citadelle reste équilibrée au drapeau (13 victoires contre 11 sur 24 matchs) : seul le défi était trop dur. Le défenseur allié passe au niveau difficile ; le robot gagne 6 essais sur 10.
- **Images du jeu** : l'image 2 montre maintenant le train (drapeau à 8, défi 34) ; les images 1 (forge) et 3 (épave) ne changent pas. Le cœur du réacteur et la fonderie ont été essayés pour l'image 3 : trop sombres, sans action au moment choisi.
- **Poids** : 1 271 Ko pour `index.html` (632 Ko en version 2), sous la limite de 2 048 Ko ; les 21 maillages d'arène font de 18 000 à 45 000 triangles.

## 10. Version 4 : musique de la cinématique (24 et 25 décembre 2026)

Demande du propriétaire : « une musique de spatiale, en cohérence avec l'univers du jeu », montrée en vidéo avant toute publication. Ses choix (listes à cocher) : trois styles à comparer, musique calculée par le jeu, validation sur une vidéo de la cinématique, cinématique seulement. Il a retenu l'**épopée spatiale**, au niveau proposé. Mesuré ensuite : calculée pendant le film, elle coûtait environ 13 s de calcul pour 36 s de film sur son PC (contre 1 s pour l'ancienne), de quoi grésiller sur un petit téléphone, l'image suivant l'horloge du son. Son choix suivant : **la graver une fois dans un fichier son intégré au jeu**.

### 10.1 La musique

- Épopée en ré mineur à 120 battements par minute, écrite sur les images : mesures commencées aux secondes impaires, si bien que l'arrivée dans le hall (13 s), le tir qui élimine (17 s) et la reprise (21 s) tombent sur un premier temps, et que le titre (28 s) arrive après une mesure de deux temps.
- Intro : cloches (la tête du thème, lente) et chœur dans l'espace ; cordes piquées et tambours qui montent jusqu'au portail ; à l'arrivée, thème héroïque aux cuivres sur les tambours ; pendant le ralenti, accord de la dominante assourdi (filtre fermé) ; reprise plus ample ; titre en ré majeur.
- Instruments calculés : nappes de scies désaccordées, chœur à formants, cuivres à filtre, cordes piquées, cloches en modulation de fréquence, basses, tambours, réverbération à convolution (salle de 3,4 s) et écho. Mélodies et instruments écrits pour le jeu, sans échantillon extérieur.
- **Fidèle à la vidéo validée** : la partition prévoyait une nappe et un grave de ré de 0 à 5 s, mais l'ancien code les programmait à un instant négatif de l'horloge du son, que le navigateur refusait sans erreur ; la vidéo validée ne les avait pas, alors qu'un « Revoir » sur un téléphone les aurait joués (9 dB de plus dans l'intro). Ils sont retirés de la partition plutôt que publiés sans avoir été entendus.

### 10.2 Fabrication (outil local)

- `outils/cine-partition.js` : partition, instruments et chaîne de la musique jusqu'à son fader ; **pas dans le jeu**.
- `outils/cine-musique.mjs` : la calcule d'un coup dans Edge (`OfflineAudioContext` à 46 080 Hz, hasard à graine), la divise par `CINE_MUSIQUE.gain` (1,25 : crête à −2,1 dB), puis ffmpeg ne fait que rééchantillonner (44 100 Hz) et encoder : **MP3 à débit variable (LAME -V6, 89 kbit/s en moyenne), 395 Ko**. Il décode ensuite le MP3 dans Edge et le compare au calcul : aucun décalage au début, niveau identique (0,00 dB), signal sur bruit de l'encodage 24,9 dB. Deux passages donnent le même son aux arrondis près (écarts sous −100 dB), pas le même fichier à l'octet près.
- Débit variable plutôt que fixe : à 96 kbit/s fixes (426 Ko), et même à 192, l'encodeur baissait toute la musique de 0,4 dB ; -V6 garde le niveau, pèse moins et mesure mieux (24,9 dB contre 23,0). -V5 (465 Ko, 26,6 dB) prendrait 93 Ko de plus dans le jeu.
- `musique/cinematique.mp3` est versionné ; l'assembleur le recopie en base64 dans le bloc `av-musique`, coupé d'un `>` tous les 1 000 caractères : une expression de `scripts/check-i18n.js` (boutons du CSS) parcourt toute suite de caractères sans accolade ni chevron en un temps qui croît comme le carré de sa longueur, et mettait plus de dix minutes sur les 540 000 caractères d'un seul tenant (2 s en tranches) ; le jeu retire ces `>` avant de décoder. Pour retoucher la musique : `cine-partition.js`, puis `cine-musique.mjs` (Edge et ffmpeg : les machines de GitHub ne le refont pas), puis l'assembleur.
- `outils/cine-video.mjs` : film MP4 de la cinématique avec le son du jeu (horloge virtuelle, son rendu hors ligne au même pas que l'image), ou le son seul (`--son-seul`) ; sert à montrer la cinématique et à mesurer le mélange.

### 10.3 Lecture dans le jeu (`jeu/86-cinematique.js`)

- Décodée au lancement du film : à la première ouverture, pendant l'attente du toucher ; avec « Revoir », l'image reste au noir jusqu'à la fin du décodage (1,5 s au plus). Jouée d'un bloc depuis le temps du film, gain rendu par `CINE_MUSIQUE.gain` ; rendue à la mémoire à la fin du film (environ 14 Mo décodée). Rien n'est décodé quand le son est coupé dans les options.
- Si l'image et le son s'écartent de plus de 0,25 s (image bloquée, son suspendu), l'horloge du son est recalée sur l'image et la musique relancée à l'image (petit fondu).
- « Passer », Échap, Entrée, Espace ou un onglet caché coupent tout ; un décodage fini après la fin du film est oublié (aucune musique derrière les menus).
- Les bruits du film (passages des fusées, freinage, coup sourd et battements de cœur du ralenti) restent calculés au moment des images, comme les sons du jeu.
- **Corrigé au passage** : avec « Revoir » (son déjà en marche), le film ne préparait pas son son : ni musique ni bruits du film, seulement les sons du jeu.
- Simulation, moteur temps réel et sons du jeu inchangés : le serveur commun ne change pas.

### 10.4 Mesures (24 et 25 décembre 2026, PC du propriétaire, Edge 159)

- **Coût du son** de la cinématique (rendu hors ligne suspendu tous les 15 pas de 1/60 s, deux passages ; PC chargé de façon variable) :

  | Version | Calcul du son pour 36 s de film |
  | --- | --- |
  | Version 3 en ligne (musique plus simple) | 1,0 à 2,3 s |
  | Épopée calculée pendant le film | 18 à 19 s (13 à 16 s sur un PC moins chargé) |
  | Épopée en MP3 (version 4) | 1,4 à 1,75 s |

  Décodage du MP3 : 0,13 à 0,23 s avec « Revoir », 0,9 s pendant l'ouverture de la page.
- **Fidélité au film validé** (son du jeu assemblé, `cine-video.mjs --son-seul`, comparé à la vidéo validée ; niveau moyen en dB) :

  | Moment | 0-5 s | 5-9 s | 9-13 s | 13-17 s | ralenti | 21-28 s | titre | LUFS |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Vidéo validée | −23,2 | −17,3 | −16,7 | −15,6 | −16,1 | −15,9 | −14,7 | −15,4 |
  | Version 4 | −23,2 | −17,3 | −16,8 | −15,6 | −16,5 | −15,8 | −14,7 | −15,5 |

  Musique au même instant que l'image (0 à 0,1 ms d'écart), crête 0,83, aucune saturation. Le ralenti varie de −15,9 à −16,7 dB d'une graine de hasard à l'autre : les sons du jeu (rayons, éliminations) changent un peu à chaque coup.
- **Blocage de l'image** (0,5 s en plein combat, simulé) : la musique repart au même retard que l'image (corrélation 0,997 sur le titre).
- **Enchaînements réels** (Edge, temps réel) : « Revoir », « Passer », « Revoir » de nouveau, « Passer » pendant le décodage, son coupé, première ouverture : conformes.
- **Poids** : 1 798 Ko pour `index.html` (1 271 Ko en version 3 ; 527 Ko de musique en base64), sous la limite de 2 048 Ko.
- **Non mesuré** : aucun vrai téléphone n'a joué la cinématique ; Safari n'a pas été essayé (s'il ne retire pas le silence de début que l'encodeur annonce, la musique y serait 25 ms en retard, imperceptible). Mélange réglé par mesures, pas à l'oreille ; le propriétaire a validé le son sur la vidéo.
