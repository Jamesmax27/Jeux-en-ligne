# Cadrage — « Volcan Boum » (`volcan-boum`)

Jeu d'adresse en arène, en 3D, en temps réel : des dragonneaux lancent des bombes volcaniques pour percer le sol sous les autres, et le dernier debout gagne la manche. Seul contre des robots (20 niveaux) ou en ligne à 4 ou à 8, robots aux places libres.

Ce document réunit :

1. les décisions du propriétaire (formulaires du 17 décembre 2026) ;
2. les écarts au cahier des charges, et leur raison ;
3. l'architecture du jeu dans le dépôt ;
4. les mesures (rempli à la fin de chaque étape) ;
5. le cahier des charges d'origine (« Caldera Boom », 17 décembre 2026), recopié tel quel.

Les règles du dépôt (`CLAUDE.md`, `CONSIGNES-JEU.md`, `docs/cadrage-temps-reel.md`) priment sur ce document.

## 1. Décisions du propriétaire

| Sujet | Choix |
| --- | --- |
| Nom | « Volcan Boum », identifiant `volcan-boum` ; en : Volcano Boom, es : Volcán Bum, pt : Vulcão Bum, de : Vulkan Bumm |
| Univers | Caldeira de nuit, lave, dragonneaux ; genre `arcade`, univers `fantasy`, 7 ans et plus |
| Caméra | **De dos, par-dessus l'épaule**, d'après une image de l'original fournie par le propriétaire : seul le cadrage est repris, tous les visuels sont originaux. Téléphone : la caméra se replace seule derrière le dragonneau ; manette gauche pour se déplacer, manette droite pour viser (marqueur fantôme), relâcher pour lancer. Ordinateur : la souris tourne la caméra (pointeur verrouillé), on vise au centre de l'écran, clic pour lancer |
| En ligne | Deux modes au choix : **4 ou 8 dragonneaux** (`ffa4`, `ffa8`) ; salle d'attente avant le départ, où chaque arrivant prend la place d'un robot ; personne n'entre une fois la partie lancée |
| Format | Match de 5 manches, île neuve à chaque manche, 6 s de classement entre deux manches |
| Fin de match | Podium, puis « Rejouer » (nouvelle recherche) ou « Accueil » |
| Bombes | À ramasser au sol |
| Étoiles | 1 : gagner ; 2 : gagner en ayant subi 2 souffles d'adversaires au plus ; 3 : sans aucun souffle d'adversaire. Ses propres bombes et l'éruption ne comptent pas |
| Pseudos | Ceux du profil du site (ticket signé, comme au tour par tour), sinon « Joueur <numéro> » |

## 2. Écarts au cahier des charges

1. **De 2 à 8 combattants**, et non toujours 4 : le parcours solo commence à 2 (niveaux 1 et 2), le mode en ligne `ffa8` en a 8, et le robot de contrôle du site joue des duels à 2. Le nombre de combattants vient de la configuration de la partie (`camps`, sinon la longueur de `ctl`) et il est gardé dans l'état (`n`).
2. **Taille de l'île selon le nombre de combattants** : rayons multipliés par √(max(4, n) / 4), soit × 1,45 à 8 (Caldeira de 7,2 à 23,2 m). La portée du lancer, la cadence d'apparition des bombes, leur nombre au sol et la cadence de l'éruption suivent. L'effondrement va plus vite sur une grande île : toute manche finit en 131 s au plus.
3. **Points** : nombre de combattants − rang (3, 2, 1, 0 à 4 ; 7 à 0 à 8). Des ex æquo prennent le meilleur rang du groupe.
4. **Caméra de dos** au lieu de plongeante (choix du propriétaire). On ne voit pas les marqueurs dans son dos : des **flèches au bord de l'écran** (couleur du lanceur, remplissage = temps restant) et une **petite carte de l'île** les montrent.
5. **Ordre de déplacement** : `[1, direction]` (16 directions, −1 pour s'arrêter) au lieu de `[1, dx, dy]` : même arrondi, un seul nombre.
6. **Grille de navigation des robots** recalculée à chaque réflexion depuis l'état (liste des cratères), jamais gardée à part, comme le prévoit la section 4 du cahier.
7. **Manche accélérée** (proposition, à retirer au besoin) : en ligne, quand la manche a commencé avec au moins un vrai joueur et qu'il n'en reste plus aucun debout, l'effondrement commence tout de suite. En solo, la chute du joueur donne l'écran de défaite tout de suite.
8. **Pas de collision entre dragonneaux** (ils se traversent, choix [M] du cahier).
9. **Pseudos des joueurs en temps réel** : petit ajout au lanceur (`public/temps-reel/lanceur.js`, `public/play.js`) et à la Rencontre du Worker (`multijoueur/src/temps-reel/rencontre.js`), accepté par le propriétaire. Le moteur commun recopié dans les jeux (`public/temps-reel/moteur.js`) ne change pas.
10. **Robots plus prudents que le tableau du cahier** (réglés d'après la mesure des niveaux) : un robot connaît toujours sa propre bombe (il ne l'oublie pas pendant son temps de réaction) ; un robot prudent ne lance pas une bombe qui tomberait trop près de lui ; il fuit en gardant sa direction, sinon tout droit à l'opposé du danger (plus de zigzags) ; sans adversaire à portée de pied, il s'approche du plus proche. En solo, le ralentissement des premiers niveaux (`mou`) ne touche que les adversaires.

## 3. Architecture

- Sources dans `sources/volcan-boum/`, assemblées dans `games/volcan-boum/index.html` par `node sources/volcan-boum/assembler.mjs` (on ne retouche jamais `index.html` à la main) :
  - `gabarit.html` : page, styles et écrans ;
  - `sim/*.js` : la simulation (bloc `jel-sim`), fonctions pures sur un état entier ;
  - `three.js` : Three.js r187 réduit (licence MIT), le même que Toboggan Turbo (bloc `vb-three`) ;
  - `jeu/*.js` : rendu, commandes, écrans, sons, solo, en ligne (bloc `vb-jeu`) ;
  - `textes/{fr,en,es,pt,de}.json` : textes du jeu et de la fiche.
- Test dédié : `scripts/tester-volcan-boum.mjs` (critères d'acceptation du cahier).

## 4. Mesures

Mesures du 17 décembre 2026, sur le PC du propriétaire (Node 22, Edge).

- **Simulation** (`node scripts/tester-volcan-boum.mjs`) : une bombe explose 20 ticks (1 s) après le lancer, à l'endroit du marqueur ; portée de 2 à 10 m ; un dragonneau au centre d'un marqueur en sort à temps ; un cratère reste 30 s et plus ; un dragonneau sans sol tombe ; points 2, 1, 0 à 3 ; étoiles 3, 2, 2, 1, 1 selon les souffles d'adversaires subis.
- **Manche accélérée** : l'effondrement commence au tick qui suit la chute du dernier vrai joueur (3,5 s après), la manche finit 10,7 s plus tard ; entre robots seuls, la manche garde ses 120 s.
- **100 manches entre robots** (niveau 2) : à 4, la plus longue dure 108,5 s, médiane 72,5 s ; à 8, la plus longue 96 s, médiane 72,5 s (cahier : 131 s au plus, médiane de 60 à 120 s).
- **Calcul** : de 0,085 à 0,16 ms par tick à 8 selon la charge de la machine (de 0,036 à 0,085 ms à 4), pour 1 ms permise.
- **Difficulté du parcours solo** (robot de niveau 2 à la place du joueur, 24 parties par niveau) : niveau 1 gagné 96 % du temps, niveaux 18 à 20 en moyenne 14 % ; détail (60 parties) : niveau 1 57 sur 60, 2 58, 3 53, 6 39, 10 21, 20 8. Aux niveaux avancés, l'éruption et la marée causent la plupart des défaites.
- **Joueur immobile** (à régler en jouant) : contre deux robots moyens en ligne, un dragonneau qui ne bouge pas tombe dans 28 manches sur 30 en 3,5 à 13 s (un robot ramasse une bombe en 1,5 s et vise le plus proche) ; un vrai joueur voit le marqueur et a 1 s pour s'écarter. Un court répit en début de manche reste possible si les enfants le trouvent trop dur (`CONFIG`).
- **Robots entre eux** (`node scripts/tester-temps-reel.mjs volcan-boum`) : difficile contre facile 100 %, moyen contre facile 92 %, difficile contre moyen 75 % ; équité 18 sur 40 ; un match de 5 manches entre robots dure de 419 à 640 s.
- **En ligne** (faux Durable Objects) : relais à 2, à 4 et à 8 sans écart de hachage sur les appareils et le serveur ; salle d'attente lancée à 2 et à 3, groupes complets de 4 et de 8, partie privée par code, départ d'un joueur (robot à sa place), pseudos du profil.
- **Poids** : 858 Ko (limite du site : 2 Mo), dont 560 Ko de Three.js réduit.
- **Affichage** : 61 images par seconde dans Edge sur ordinateur (1 366 × 768) ; captures au doigt en portrait (390 × 844) et en paysage (844 × 390), sans erreur. Vignettes des joueurs à 8 avec les points : pseudos de 16 caractères lisibles en entier (coupés entre deux mots, police réduite jusqu'à 8 px) à 360, 390, 844 et 1 366 px de large ; seul un mot de 16 lettres sans espace est coupé dans le mot sur un petit téléphone.

## 5. Cahier des charges d'origine

> Recopié tel quel le 17 décembre 2026 (nom de travail « Caldera Boom »). Les tableaux ont seulement été remis en forme.

### 1. Résumé et périmètre

Caldera Boom est un jeu d'adresse en arène pour 4 combattants, humains ou bots : chacun lance des bombes à retardement pour percer le sol sous les autres, et le dernier debout gagne la manche.

Ce document est destiné à Claude Code, dans le dépôt du site Free Micro Games. Le jeu se branche sur le moteur temps réel du site et suit ses règles : un seul fichier, 5 langues, parcours solo de 20 niveaux, robots aux places libres. Les règles du dépôt (CLAUDE.md, CONSIGNES-JEU.md, docs/cadrage-temps-reel.md) priment sur ce document en cas de conflit.

Concepts repris de l'inspiration (mini-jeu « Acidic Atoll » de Pummel Party) :
- une île en anneau, avec un trou au milieu ;
- un sol qui se détruit au fil de la manche ;
- des projectiles à ramasser puis à lancer ;
- le dernier survivant gagne.

Ce qui change :
- l'univers : une caldeira volcanique entourée de lave, à la place de l'atoll dans l'acide ;
- le projectile : une bombe lancée en cloche, qui explose 1 seconde après le lancer, avec un marqueur d'impact visible par tous ;
- le souffle de l'explosion repousse les joueurs proches ;
- le trou central est un lac de lave qui entre en éruption en fin de manche ;
- la caméra : vue plongeante qui suit le joueur, à la place de la vue par-dessus l'épaule.

Ce qui n'est pas repris : noms, personnages, décors, sons et visuels de l'original. Tous les éléments du jeu sont originaux.

Priorités utilisées dans ce document : [M] indispensable en version 1, [S] souhaitable, [C] optionnel.

Hors périmètre de la version 1 : saut, objets bonus, réactions en chaîne entre bombes, équipes, discussion écrite entre joueurs.

### 2. Univers et direction artistique

L'arène est le sommet d'un volcan : un anneau de roche noire posé sur la lave, avec un lac de lave au centre.

| Élément | Choix |
| --- | --- |
| Décor | Caldeira de nuit : basalte noir veiné d'orange, lave autour et au centre, légère pluie de cendres |
| Personnages | 4 dragonneaux originaux, un par place : rouge, bleu, vert, jaune, avec des cornes de forme différente pour les reconnaître sans la couleur |
| Projectile | « Bombe volcanique » : une boule de roche incandescente, crachée par des fumerolles du sol |
| Élimination | Sans violence : un dragonneau ne craint pas la lave. Il fait plouf, ressort à la nage et s'assoit sur un rocher pour regarder la suite |
| Ton | Comique, adapté dès 7 ans : pas de peur, pas de moquerie du perdant |
| Rendu | 3D simple, avec Three.js réduit recopié dans le fichier (procédé de games/toboggan-turbo/) |

Aucun élément visuel de l'original n'apparaît : ni liquide vert, ni île de sable, ni canyon, ni barils, ni machine.

Technique conseillée pour le sol [S] : un plan dont la texture est un canvas (l'anneau, moins les cratères). Chaque explosion y dessine un disque transparent bordé de roche sombre, et la lave animée apparaît dessous.

### 3. Règles et déroulement

Une manche oppose toujours 4 combattants ; le dernier debout la gagne.

1. Départ : les 4 combattants sont placés à 90° les uns des autres sur l'anneau, sans bombe. Compte à rebours de 3 s.
2. Jeu : chacun se déplace, ramasse une bombe, la lance. Chaque explosion creuse un cratère définitif.
3. Chute : un combattant tombe dès que le point sous ses pieds n'est plus du sol. Il est éliminé pour la manche et la regarde en spectateur.
4. Fin : il reste un seul combattant debout. Si les derniers tombent au même instant, ils sont ex æquo.
5. Durée : 60 à 120 s visées. L'éruption puis l'effondrement (section 6) terminent toute manche en 131 s au plus.

Points par manche : 3 points au 1er, 2 au 2e, 1 au 3e, 0 au 4e. Des ex æquo reçoivent chacun les points de leur rang.

| Contexte | Format |
| --- | --- |
| Parcours solo | 1 niveau = 1 manche ; gagner = finir 1er |
| En ligne, et contre des robots depuis l'écran « Jouer en ligne » | Match de 5 manches ; le plus grand total de points gagne ; île neuve à chaque manche ; 6 s de classement entre deux manches |

Un match en ligne dure 12 minutes au plus (5 × 140 s), sous la limite de 20 minutes du moteur.

### 4. Terrain

Le sol est défini par la forme de la carte, moins la liste des cratères ; tout le reste en est déduit.

- Repère : centre de l'île en (0, 0), distances en mètres.
- Carte « Caldeira » (carte de base) : un anneau de rayon intérieur 5 m et de rayon extérieur 16 m.
- Cratère : un disque (centre, rayon, place du lanceur). La liste ne fait que grandir pendant une manche.
- Test du sol : un point est du sol s'il est dans la forme de la carte et hors de tous les cratères. Les distances se comparent au carré.
- Chute : testée à chaque tick sur le centre du combattant, y compris pendant un recul. Aucun mur, aucun saut.
- Combattants entre eux : ils se traversent, sans collision [M] ; légère poussée mutuelle [C].
- Données déduites, gardées hors de l'état et reconstruites à l'identique sur chaque appareil : texture du sol, grille de navigation des robots (cases de 1 m).
- Taille : moins de 200 cratères attendus par manche ; l'instantané de l'état pèse quelques Ko.

### 5. Bombes

Une bombe explose exactement 1 seconde après le lancer, à l'endroit annoncé par un marqueur visible de tous. Ce délai fait du jeu un jeu d'adresse, pour celui qui vise comme pour celui qui esquive.

1. Apparition : une fumerolle crache une bombe sur le sol toutes les 1,2 s, tant qu'il y en a moins de 5 au sol. Le point est tiré au hasard sur le sol, à 2 m au moins de tout combattant et à 1 m au moins d'un bord. Au départ, 4 bombes sont posées à mi-chemin entre deux voisins.
2. Ramassage : automatique, en passant à moins de 0,9 m. Un combattant porte une seule bombe.
3. Visée : le joueur désigne un point au sol, entre 2 m et 10 m de lui. Un marqueur fantôme le montre avant le lancer.
4. Lancer : la bombe part en cloche. Le vol dure 1,0 s quelle que soit la distance. Le marqueur d'impact, un cercle de la taille du cratère qui se remplit pendant le vol, apparaît chez tous les joueurs dès le lancer.
5. Explosion : à l'atterrissage, cratère de 1,8 m de rayon. Tout combattant dont le point d'appui est dans le cratère tombe.
6. Souffle : tout combattant à moins de 4 m, lanceur compris, est repoussé à l'opposé de l'explosion. Recul de 9 m/s au bord du cratère, nul à 4 m, amorti en 0,35 s ; les commandes sont coupées pendant le recul.
7. Après le lancer : 0,4 s avant de pouvoir ramasser de nouveau.

Une bombe posée dont le sol disparaît tombe dans la lave. Une bombe qui atterrit dans le vide explose quand même, avec son souffle.

Pourquoi ces valeurs : à 5,5 m/s, sortir d'un cratère depuis son centre prend 0,33 s. Il reste environ 0,6 s pour voir le marqueur et réagir. Dans le même temps, une cible en mouvement parcourt 5,5 m : le lanceur doit viser devant elle.

### 6. Éruption et effondrement

Toute manche se termine en 131 s au plus, même si personne ne lance de bombe.

| Moment de la manche | Événement |
| --- | --- |
| 40 s | Annonce : grondement, secousse, texte du type « Le volcan se réveille ! » |
| 45 s | Éruption : le lac central tire des bombes volcaniques, 1 toutes les 2,5 s |
| 45 s à 120 s | La cadence monte régulièrement, jusqu'à 1 bombe toutes les 0,6 s |
| 115 s | Annonce de l'effondrement |
| 120 s | Effondrement : chaque bord du sol recule de 0,5 m par seconde, jusqu'à disparition (11 s au plus) |

- Une bombe d'éruption suit les règles de la section 5 (marqueur, cratère, souffle), avec un vol de 1,5 s et un marqueur d'une autre couleur.
- Cible : une fois sur deux un point de sol au hasard, une fois sur deux un point à moins de 3 m d'un combattant debout tiré au hasard. Rester immobile ne protège donc pas.
- Les cratères d'éruption n'appartiennent à aucune place.

### 7. Caméra et commandes

La caméra regarde l'île d'en haut, inclinée d'environ 55°, et suit le joueur sans jamais tourner.

- Cadrage : au moins 20 m de terrain visibles dans la plus petite dimension de l'écran ; davantage en paysage et sur ordinateur. La portée de lancer (10 m) tient donc toujours à l'écran.
- Lisibilité : personnages trapus, environ 1,4 m de large à l'échelle du terrain, soit 27 px sur un téléphone de 390 px de large.
- Éliminé : la caméra recule pour montrer toute l'île.

| Action | Tactile | Clavier et souris | Clavier seul |
| --- | --- | --- | --- |
| Se déplacer | Manette virtuelle à gauche | ZQSD en français, WASD ailleurs (lecture de event.code), ou flèches | Flèches |
| Viser | Manette virtuelle à droite : la direction et la longueur du glissé donnent le point visé | Position de la souris | Espace maintenu : le point visé s'éloigne devant le personnage, de 2 m à 10 m en 0,8 s |
| Lancer | Relâcher la manette droite | Clic | Relâcher Espace |
| Pause | Bouton toujours visible | Échap ou P | Échap ou P |

- Le marqueur fantôme de visée s'affiche tout de suite sur l'appareil du joueur, avant que la simulation applique l'ordre.
- La direction de déplacement est arrondie à 16 directions ; un ordre part seulement quand elle change, un par tick au plus.
- Cibles tactiles de 44 px au moins ; portrait et paysage.

### 8. Robots

Toute place sans vrai joueur est tenue par un robot, dès le départ ou quand un joueur part ; le robot fait partie de la simulation, avec 3 niveaux.

Priorités, dans cet ordre, à chaque réflexion (toutes les 0,2 s) :

1. Esquiver : s'il est dans un marqueur d'impact (rayon du cratère plus une marge), rejoindre le point de sol sûr le plus proche, hors de tous les marqueurs.
2. Éviter le vide : ne jamais se diriger vers un point sans sol à 1,5 m devant lui.
3. Lancer : s'il porte une bombe, choisir un adversaire debout à portée, viser sa position future selon le niveau, ajouter une erreur, lancer.
4. S'armer : sinon, aller à la bombe au sol la plus proche qu'il peut atteindre.
5. Se placer : sinon, rejoindre la plus grande zone de sol, à distance des autres.

Les trajets passent par la grille de navigation de la section 4 (recherche en largeur).

| Réglage | Niveau 1 | Niveau 2 | Niveau 3 |
| --- | --- | --- | --- |
| Temps de réaction à un marqueur (s) | 0,6 | 0,4 | 0,25 |
| Oubli d'esquiver | 1 fois sur 4 | 1 fois sur 10 | jamais |
| Erreur de visée (rayon, m) | 3 | 1,8 | 0,8 |
| Anticipation du déplacement de la cible | aucune | la moitié | complète |
| Délai entre ramassage et lancer (s) | 1,5 | 0,9 | 0,4 |
| Choix de la cible | le plus proche | le plus proche | celui qui a le moins de sol pour fuir |

- Le robot ne connaît que ce qu'un joueur voit : positions, bombes, marqueurs. Son hasard vient de alea.
- Niveau 1 battable par un enfant attentif ; niveau 3 difficile pour un adulte.
- Les seuils de force, d'équité entre places et de variété sont ceux du robot de contrôle (docs/cadrage-temps-reel.md, section 8).

### 9. Multijoueur en ligne

Le jeu se branche sur le moteur temps réel existant du site (blocs jel-tr et jel-sim), sans nouvelle couche réseau et sans modifier le moteur, le lanceur ni le Worker. Le modèle à suivre est games/toboggan-turbo/ (docs/cadrage-temps-reel.md, sections 16 à 18).

Contrat de la simulation (JEL_SIM) :

| Élément | Valeur |
| --- | --- |
| camps | 4 |
| modes | ffa4 : { equipes: [0, 1, 2, 3], robots: [] } — chacun pour soi, 1 à 4 vrais joueurs, robots aux places libres |
| cartes | caldeira, crete, double, ou au hasard (section 10) |
| reglages | tickMs: 50, delaiEntree: 1 |
| periodeBot | 4 ticks |
| État | Entier : positions en virgule fixe (1/256 m), durées en ticks, racineEntiere() du moteur. Contenu : 4 combattants, bombes au sol et en vol, cratères, manche, points |
| Ordres | [1, dx, dy] se déplacer (−100 à 100) ; [2, x, y] lancer vers le point visé, ramené à la portée permise |
| fin | Après la 5e manche : gagnant = place au plus grand total (−1 en cas d'égalité), scores = total par place |
| Sons et effets | Liste sorties, hors de l'état, comme Toboggan Turbo |

Parcours en ligne : mêmes écrans et mêmes repères que Toboggan Turbo (data-tr, #trCode, #trJoueurs, #trLancer, #reseau).

- « Jouer en ligne » : choix de la carte et du niveau des robots, puis « Partie rapide », « Créer une partie privée » ou « Rejoindre avec un code ».
- Partie rapide : 15 s de recherche au plus, bouton « Jouer contre des robots maintenant ». Personne, ou hors connexion : le même match sur l'appareil contre 3 robots.
- Partie privée : code de 4 caractères saisi sur un pavé de touches, « Lancer avec n joueurs » dès 2 joueurs.
- Un joueur qui quitte ou perd le réseau est remplacé par un robot ; le match continue.
- Éliminé pendant une manche : écran « Tu es éliminé », avec « Regarder la suite » (choix par défaut) et « Quitter la partie ». Le joueur revient à la manche suivante.
- En ligne, le menu de pause n'arrête pas la partie. Un match en ligne ne donne ni étoiles ni niveau débloqué.
- Étiquettes des places : « Toi », « Joueur 2 », « Robot ».

Limite du moteur actuel : un vrai joueur ne peut pas entrer dans une partie déjà lancée ; il rejoint avant le départ.

### 10. Parcours solo : 20 niveaux

Le bouton « Jouer » ouvre un parcours de 20 niveaux contre des robots, avec une nouveauté tous les 2 niveaux ; un niveau est une manche de 1 à 2 minutes.

| Niveaux | Nouveauté | Adversaires |
| --- | --- | --- |
| 1–2 | Carte « Caldeira », sans éruption. Tutoriel animé en 3 étapes : bouger, ramasser, viser et lancer | 1 robot de niveau 1 |
| 3–4 | Mêlée | 2, puis 3 robots de niveau 1 |
| 5–6 | Éruption du lac central | 3 robots de niveau 1 |
| 7–8 | Carte « Crête » : anneau étroit, de 8 m à 15 m de rayon | 3 robots, niveaux 1 et 2 |
| 9–10 | Grosses bombes : 1 bombe sur 5, cratère de 2,7 m, vol de 1,4 s | 3 robots de niveau 2 |
| 11–12 | Carte « Double anneau » : deux anneaux (4 à 8 m, 12 à 16 m) reliés par 4 ponts de 3 m de large | 3 robots de niveau 2 |
| 13–14 | Marée de lave : toutes les 20 s, le bord extérieur recule de 2 m pendant 5 s, après 3 s d'annonce | 3 robots de niveau 2 |
| 15–16 | Dalles fissurées : zones visibles qui s'effondrent 1,5 s après le premier passage | 3 robots, niveaux 2 et 3 |
| 17–18 | Carte « Gruyère » : Caldeira déjà percée de 12 cratères au départ | 3 robots de niveau 3 |
| 19–20 | Toutes les nouveautés mélangées, éruption dès 30 s | 3 robots de niveau 3 |

L'effondrement à 120 s reste actif à tous les niveaux, y compris ceux sans éruption.

Étoiles par niveau (60 au total) :
- 1 étoile : gagner la manche ;
- 2 étoiles : gagner en ayant subi 2 souffles au plus ;
- 3 étoiles : gagner sans subir aucun souffle.

En ligne : cartes « Caldeira », « Crête » et « Double anneau » ; éruption et grosses bombes actives ; ni marée ni dalles fissurées en version 1.

Tutoriel, sélection des niveaux, sauvegarde, pause, écrans de victoire et de défaite, messages FMG.reportEnd et FMG.reportComplete : selon CONSIGNES-JEU.md. En solo, la pause fige la simulation.

### 11. Interface, sons et retours visuels

Chaque action a un retour visuel et sonore immédiat, lisible sur un téléphone de 390 × 844.

- En jeu : 4 vignettes (couleur, étiquette, points, debout ou éliminé), temps de la manche, numéro de manche, bouton pause, bouton son.
- Bombe portée : visible au-dessus du personnage.
- Marqueurs d'impact : couleur de la place du lanceur, autre couleur pour l'éruption ; le remplissage progressif indique le temps restant sans dépendre de la couleur.
- Explosion : éclair, onde du souffle, légère secousse de l'écran, bord du cratère rougeoyant.
- Chute : plouf comique, puis le dragonneau rejoint son rocher de spectateur.
- Annonces : départ, éruption, effondrement, dernier survivant.
- Fin de manche : classement et points. Fin de match : podium, « Rejouer », « Accueil ».
- Sons en Web Audio, sans fichier : ramassage, lancer, sifflement du vol, explosion, plouf, grondement, victoire, défaite. Bouton pour couper le son, choix mémorisé.
- Messages : neutres ou encourageants ; aucun ne se moque d'un perdant.
- Tous les textes passent par le module de traduction du site (5 langues).

### 12. Contraintes techniques et fiche du jeu

Le jeu respecte toutes les règles de CLAUDE.md, de CONSIGNES-JEU.md et de docs/cadrage-temps-reel.md ; ce tableau fixe seulement ce qui est propre à ce jeu.

| Point | Valeur |
| --- | --- |
| Fichier | Un seul games/<id>/index.html, moins de 2 Mo, aucune adresse Internet |
| Blocs, dans l'ordre | Traductions, sauvegarde, jel-tr (recopié par node scripts/i18n-jeu.mjs --assembler <id>), jel-sim, code du jeu |
| game.json | "temps_reel": true, "places": 4, "genre": "arcade", "univers": ["fantasy"], "ages": "7+", "niveaux": 20, "etoiles": 60, "consignes": 2 |
| Écrans | Portrait d'abord (360 à 430 px de large), paysage, ordinateur 1366 × 768 avec le décor sur toute la largeur |
| Fluidité | 60 images par seconde visées sur un téléphone de milieu de gamme ; moins de 1 ms de calcul par tick |
| Réglages | Toutes les valeurs de la section 13 dans un seul objet de configuration de jel-sim |
| Contrôles à passer | node scripts/tester-temps-reel.mjs <id> jusqu'à « Temps réel : tout est bon », puis les contrôles habituels d'un jeu (validation, langues, référencement, sauvegarde) |
| Ce document | À ranger dans docs/cadrage-<id>.md, comme les autres cadrages |
| Livraison | Sur une branche, par pull request |

Si le jeu a besoin d'une modification du moteur commun, du lanceur ou du Worker, Claude Code s'arrête et la demande au propriétaire.

### 13. Paramètres d'équilibrage

Ces valeurs de départ viennent d'un calcul, sans essai en jeu : elles sont à régler après les premières parties.

| Paramètre | Valeur de départ |
| --- | --- |
| Carte « Caldeira » : rayon intérieur / extérieur | 5 m / 16 m |
| Vitesse d'un combattant | 5,5 m/s |
| Portée du lancer | 2 m à 10 m |
| Durée de vol d'une bombe | 1,0 s |
| Rayon du cratère | 1,8 m |
| Rayon du souffle | 4 m |
| Recul du souffle | 9 m/s au plus, amorti en 0,35 s |
| Rayon de ramassage | 0,9 m |
| Apparition des bombes | 1 toutes les 1,2 s, 5 au sol au plus |
| Délai après un lancer | 0,4 s |
| Début de l'éruption | 45 s |
| Cadence de l'éruption | de 2,5 s à 0,6 s entre deux bombes |
| Vol d'une bombe d'éruption | 1,5 s |
| Effondrement | à 120 s, 0,5 m/s par bord |
| Compte à rebours | 3 s |
| Manches d'un match en ligne | 5 |
| Points par rang | 3 / 2 / 1 / 0 |
| Classement entre deux manches | 6 s |

Cible de réglage : une manche entre 4 robots de niveau 2 dure 60 à 120 s.

### 14. Ordre de réalisation et critères d'acceptation

Le jeu se construit en 7 étapes, chacune vérifiée avant la suivante.

1. Lecture : CLAUDE.md, CONSIGNES-JEU.md, docs/cadrage-temps-reel.md (sections 5, 8 et 16 à 18), code de games/toboggan-turbo/. Ranger ce document dans docs/.
2. Simulation (jel-sim, sans affichage) : terrain, déplacements, bombes, souffle, chute, éruption, effondrement, manches, fin. Vérification : rejeu identique et état entier dans tester-temps-reel.mjs.
3. Robots, 3 niveaux. Vérification : seuils du robot de contrôle ; 100 manches entre robots finissent toutes en 131 s au plus.
4. Affichage et commandes : caméra, sol, marqueurs, tactile, clavier et souris. Vérification : captures à 390 × 844 et à 1366 × 768.
5. Parcours solo : 20 niveaux, tutoriel, étoiles, sauvegarde, pause, sons.
6. En ligne : écrans, partie rapide, partie privée, élimination, match de 5 manches. Vérification : tester-temps-reel.mjs --navigateur.
7. Finitions : 5 langues, fiche, jaquette, tous les contrôles du dépôt, pull request.

Critères d'acceptation :
- [ ] Une bombe explose 1,0 s après le lancer, à l'endroit du marqueur, au même tick sur tous les appareils.
- [ ] Un joueur placé au centre d'un marqueur peut en sortir avant l'explosion.
- [ ] Chaque explosion laisse un cratère définitif ; un combattant sans sol sous ses pieds tombe.
- [ ] Toute manche se termine en 131 s au plus.
- [ ] Hors connexion, une partie contre 3 robots démarre tout de suite.
- [ ] En partie rapide sans autre joueur, les robots arrivent en 16 s au plus.
- [ ] Une partie privée se joue à 2, à 3 et à 4 avec le code.
- [ ] Un joueur qui quitte est remplacé par un robot et le match continue.
- [ ] Le niveau 1 se gagne au premier essai ; le niveau 20 demande de l'entraînement.
- [ ] Tous les contrôles automatiques du dépôt passent.

Essais à faire par le propriétaire : niveau 1 sur un téléphone ; partie privée entre deux téléphones, l'un en wifi, l'autre en 4G ; coupure du réseau en pleine manche.

### 15. Décisions à valider et hypothèses

Six choix sont à confirmer par le propriétaire ; le premier bloque la création du dossier, car l'identifiant d'un jeu ne change jamais.

| Décision | Choix proposé | Autre possibilité |
| --- | --- | --- |
| Nom et identifiant | « Caldera Boom », caldera-boom | Tout autre titre sans article au début |
| Univers | Volcan et dragonneaux (fantasy) | Banquise qui se brise et pingouins (animaux) ; beignet géant sur chocolat chaud (cuisine). Les règles restent les mêmes |
| Caméra | Plongeante : tout le monde voit les marqueurs, jouable au pouce | Par-dessus l'épaule : plus immersive, moins lisible sur téléphone, plus proche de l'original |
| Format en ligne | Match de 5 manches avec le même groupe | Une seule manche par partie, puis nouvelle recherche |
| Bombes | À ramasser sur le sol | Illimitées, avec un délai de recharge |
| Âge conseillé | 7+ | 6+ ou 8+ |

Vérifié dans le dépôt le 17 décembre 2026 : règles d'un jeu (un fichier, 5 langues, 20 niveaux, sauvegarde), moteur temps réel et son contrat, modèle Toboggan Turbo, listes fermées des genres et des univers.

Non vérifié :
- La fiche wiki de l'original était inaccessible. Les règles de l'original viennent du résumé et des deux captures fournis par le propriétaire.
- Les valeurs d'équilibrage n'ont été testées dans aucun prototype.
- Le délai ressenti entre le geste et le personnage (un tick, plus le trajet réseau) est à juger sur de vrais téléphones.
- Le moteur accepte aussi un état en nombres à virgule (flottants: true). L'état entier est proposé parce que le robot de contrôle le vérifie nombre par nombre ; Claude Code peut choisir l'autre voie si elle simplifie nettement le code.
- Les seuils de force des robots pour un jeu à 4 en chacun pour soi sont à lire dans scripts/tester-temps-reel.mjs.
- L'affichage des pseudos des autres joueurs en temps réel est à vérifier dans docs/consigne-amis.md.
