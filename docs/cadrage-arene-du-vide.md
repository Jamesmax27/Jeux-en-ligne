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

- **Le joueur est maître de son corps.** L'appareil déplace son pilote à chaque image avec la même fonction physique que la simulation (`O.mouvoir`, gravité, marches, rampes, tremplins, portails) et envoie sa position 10 fois par seconde (ordre BOUGER, en centimètres, avec la vitesse et l'état du saut). La simulation la vérifie : vitesse plausible (34 m/s, tremplins compris), pas de traversée de mur, portail franchi par un compteur ; elle rogne ce qui ne va pas. Si l'appareil reste plus de 0,35 s à plus de 0,5 m de la position acceptée (et que rien n'a été accepté depuis 30 ticks), il se recale.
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
- **Poids** : 618 Ko pour `index.html` ; jaquette 28 Ko, images du jeu 27 à 39 Ko.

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
