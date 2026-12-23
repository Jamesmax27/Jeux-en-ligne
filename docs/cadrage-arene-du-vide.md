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

- **Position envoyée 20 fois par seconde** au lieu de 10 (`PRED.envoi`, `jeu/50-partie.js`) : en pair-à-pair, les autres appareils reçoivent une position à chaque tick. En relais, le moteur commun groupe les ordres toutes les 100 ms (`LOT_MS`) : les positions arrivent par deux, aucune n'est perdue. Débit mesuré : 82 messages au plus par fenêtre de 10 s (73 en version 1, limite du Duel 150).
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
- `outils/essai-reseau.mjs --envoi <ms>` : intervalle d'envoi des positions (50 par défaut, comme le jeu).
- `window.ADV_QUALITE` (lu seulement avec `JEL_DEBUG`, posé par `vues.mjs` et `mesure.mjs`) : impose un niveau de qualité et coupe la baisse automatique ; `ADV_TEST.qualite()` donne le niveau, l'échelle et le rendu logiciel ; `ADV_TEST.autres()` donne, pour chaque pilote, la position dessinée, la position visée, l'écart qui s'efface et la position de la simulation.

### Pour plus tard (pas fait)

- En relais, le moteur commun n'envoie les ordres groupés que toutes les 100 ms (`LOT_MS` de `public/temps-reel/lanceur.js`) : descendre à 50 ms rendrait le relais aussi fluide que le pair-à-pair pour ce jeu, mais touche le serveur commun et le débit de tous les jeux (pull request à part, sur décision du propriétaire).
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
