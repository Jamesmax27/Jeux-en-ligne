# « Tempête de cocos » — cadrage (jeu de frappe en temps réel, jusqu'à 8 pirates)

> Demande du propriétaire du 17 décembre 2026 : s'inspirer du **principe** d'un jeu de fête (des objets arrivent, on les frappe au bon moment, le plus de points gagne), sans copier ce jeu ni son décor, jusqu'à 8 joueurs, robots aux places libres, solo et multijoueur, « complet », avec des idées nouvelles. Questions posées au début, puis développement d'une traite (comme « Qui a jeté le sort ? »).
> À lire avec `docs/cadrage-temps-reel.md` (moteur temps réel, sections 5, 16, 17, 19) et `CONSIGNES-JEU.md`.
> Sources du jeu : `sources/tempete-de-cocos/` ; ne jamais modifier `games/tempete-de-cocos/index.html` à la main (`node sources/tempete-de-cocos/assembler.mjs`, puis `node scripts/tester-tempete-de-cocos.mjs`).
> On ne reprend que la mécanique (frapper au bon moment, deux hauteurs de frappe, score d'équipe) : nom, personnages, décor, caméra, objets et règles ajoutées sont originaux.

## 1. Décisions du propriétaire (17 décembre 2026, listes à cocher)

| Sujet | Décision |
| --- | --- |
| Univers | **Pirates dans la tempête** : chaque équipe a son bateau ; l'équipage, debout sur des tonneaux, renvoie noix de coco, poissons volants et boulets. Univers `ocean` |
| Rendu | **3D, caméra fixe** |
| Modes | **Les quatre** : chacun pour soi (jusqu'à 8), équipes 4 contre 4, 4 équipes de 2, tous contre un géant. La partie rapide n'en utilise qu'un |
| Nouveautés | **Renvoi chez l'adversaire** et **fièvre + super-frappe d'équipe**. Non retenus : objets spéciaux (bombe, lourd, doré, géant) et bonus à attraper |
| Geste | **Deux frappes, haute et basse** |
| Format | **3 manches courtes** (environ 60 s, une règle par manche) |
| Âge | **6+** |
| Fusion | **Par Claude**, dès que tous les contrôles sont verts (CLAUDE.md, section 12) |

## 2. Choix de Claude (à corriger si besoin)

| Sujet | Choix | Raison |
| --- | --- | --- |
| Titre | **Tempête de cocos** (`tempete-de-cocos`) ; en : Coconut Storm, es : Tormenta de cocos, pt : Tempestade de cocos, de : Kokosnuss-Sturm | court, drôle, traduisible, dit l'action |
| Personnages | équipage d'**animaux pirates** (chat, chien, ours, lapin, raton laveur, cochon, renard, grenouille) | original, lisible de loin, plaît aux petits |
| Partie rapide | mode **équipes 4 contre 4** seulement | la Rencontre ne réunit que des joueurs du même mode : un seul mode garde assez de monde par groupe |
| Partie privée | le créateur choisit le mode ; la **première lettre du code** le donne (comme Poussière d'Empire) | ceux qui rejoignent n'ont rien à choisir |
| Identité en ligne | « Toi », « Joueur 2 », « Robot » (aucun pseudo) | le moteur temps réel ne transporte pas de pseudo (même limite que les autres jeux temps réel) |
| Objets | noix de coco, poissons volants, ananas, bouteilles, boulets du canon : ils diffèrent par la trajectoire et la vitesse, **pas par la règle** | pas d'« objets spéciaux » (non retenus) ; la variété vient des trajectoires |
| Raté | ni points négatifs ni vies perdues (sauf la coque du navire face au géant) | jeu 6+ bienveillant |
| Personnalisation | espèce, chapeau, rame, débloqués avec les étoiles (aucun achat) | rejouer la carrière |
| Géant | **la Grande Pieuvre**, coiffée d'un tricorne, qui lance les objets avec ses tentacules | création originale, pas de peur |

## 3. Le jeu

Une tempête secoue la mer des Cocotiers. Chaque équipe est sur son bateau ; les marins, debout sur des tonneaux, tiennent une rame. Des objets arrivent sur chacun d'eux, **en hauteur** (ils tombent du ciel ou arrivent en cloche) ou **au ras du pont** (poissons qui sautent, objets qui rasent l'eau). Le joueur frappe en haut ou en bas au bon moment.

- **Lecture du moment** : devant chaque marin, deux anneaux (haut et bas). Un cercle qui se resserre sur l'anneau montre l'instant parfait, quelle que soit la trajectoire.
- **Qualité du coup** : Parfait (100), Bien (60), Juste (30), Raté (0). Fenêtres : ±65, ±130, ±200 ms (6+). Une frappe dans le vide fait perdre la série et bloque la rame un court instant (on ne gagne rien à frapper sans arrêt).
- **Renvoi** : un coup **parfait** renvoie l'objet chez l'adversaire (à la hauteur de la frappe : haute = en cloche, basse = au ras de l'eau). Il arrive chez le marin d'en face (équipes), chez le meneur (chacun pour soi, ou chez le deuxième si l'on mène). Un objet renvoyé vaut plus à chaque échange (×2, ×3, ×4 au plus) ; s'il est manqué, l'équipe qui l'a envoyé marque les points.
- **Fièvre** : 5 coups parfaits de suite → fièvre pendant 8 s (rame en feu doré, points ×2). Un raté l'arrête.
- **Canon d'équipe (super-frappe)** : les coups réussis remplissent la jauge de l'équipe. Pleine, le bouton Canon s'allume chez tous les marins de l'équipe : le premier qui appuie ouvre 3 s pour que les autres appuient aussi ; le canon tire alors **autant de boulets que de marins qui ont appuyé** sur l'équipe adverse (prime à chaque marin), boulets qui valent ×3 s'ils sont renvoyés. Chacun pour soi : jauge à soi, tir aussitôt. Face au géant : gros dégâts.
- **Trois manches** (environ 60 s chacune, 6 s d'entracte avec le classement) : 1 « Grain léger » ; 2 « Coup de vent » (rafales qui courbent les trajectoires et changent la vitesse en route) ; 3 « Grande tempête » (points ×2, rythme plus rapide, éclairs, bateau qui tangue).
- **Modes** (8 camps pour le moteur dans les quatre) : `equipes` (4 contre 4 : deux navires), `chacun` (8 barques), `duos` (4 chaloupes de 2), `geant` (un grand galion contre la Grande Pieuvre : renvois parfaits et canon lui font perdre ses forces ; ratés et objets manqués abîment la coque ; on gagne ensemble si elle s'enfuit avant la fin de la 3e manche).
- **Fin** : l'équipe (ou le marin) au plus gros total gagne ; égalité possible. Géant : victoire commune ou défaite commune.

### Solo

- **Carrière de 20 niveaux** contre des robots (sauvegarde, 3 étoiles par niveau, 60 étoiles) : une nouveauté tous les 2 ou 3 niveaux (frappe haute, basse, mélange, poissons, renvoi, fièvre, coup de vent, canon, duos, premier géant, 4 contre 4, grande tempête, chacun pour soi à 8, nuit…, grande pieuvre finale). Un niveau = une partie d'une à trois manches courtes (30 à 50 s). Victoire = gagner la partie ; étoiles selon le score personnel.
- **Partie libre** : les quatre modes contre des robots (facile, moyen, difficile), règles de la partie en ligne.
- **Vestiaire** : espèce, chapeau, rame.

## 4. Architecture

```text
games/tempete-de-cocos/index.html      (assemblé par sources/tempete-de-cocos/assembler.mjs)
├─ jel-i18n-textes, jel-i18n, jel-sauvegarde, jel-tr     modules communs (i18n-jeu.mjs)
├─ jel-sim     sources/…/sim/*.js : données, niveaux, partie, robots (contrat jel-sim, état ENTIER)
├─ tc-three    sources/…/three.js : Three.js r187 réduit (le même bloc que Toboggan Turbo, licence MIT)
└─ tc-jeu      sources/…/jeu/*.js : scène 3D, marins, objets, sons, partie, menus, leçons, affiche
```

- **Simulation entièrement entière**, tick de 50 ms, délai d'entrée d'un tick. Les objets ne sont pas déplacés tick par tick : chacun est un **horaire** (`td` départ, `ta` arrivée à l'anneau, en ms de partie, zone, type, source, échange). Le dessin calcule la trajectoire d'après l'heure ; la simulation ne fait que créer, juger et retirer.
- **Le coup est jugé à l'instant du toucher, sur l'appareil.** L'ordre `FRAPPER [1, zone, kFrappe, msDansLeTick]` porte l'heure exacte du geste ; la simulation cherche l'objet ouvert de ce marin, à cette hauteur, le plus proche de cette heure, et note la qualité. Le délai du réseau ne change donc rien au jugement (même principe que le tir du « Dernier Sas » : le tireur dit qui il touche). Bornes : geste au plus 2 s dans le passé, 0,5 s dans le futur de l'état (l'affichage en ligne peut anticiper un peu l'horloge, voir ci-dessous) ; 150 ms au moins entre deux gestes.
- **Un objet reste ouvert 2 s après son arrivée** pour un humain (le geste d'un joueur relayé peut arriver tard) ; l'appareil montre aussitôt sa propre prédiction (Parfait, Raté…), l'état confirme ensuite.
- **Horloge d'affichage lissée** : l'appareil dessine à une heure qui avance avec l'horloge réelle et se recale doucement sur l'état (200 ms d'avance au plus) : un paquet en retard ne fige jamais un objet en l'air.
- **Robots dans le pas** (`bot()` ne renvoie rien) : à l'arrivée d'un objet chez un marin tenu par un robot, la simulation tire son erreur de timing (écart selon le niveau, oublis), comme un geste humain. Ils appuient aussi sur le canon avec un délai.
- **Chaque marin a sa propre suite d'objets** : jamais de course entre deux joueurs pour le même objet (le réseau ne décide de rien). Les renvois et boulets sont placés dans la suite du marin visé sans chevaucher ses autres objets (300 ms d'écart au moins).
- **Ordres** : `FRAPPER [1, zone, k, ms]`, `CANON [2]`, `STYLE [3, espèce, chapeau, rame]` (préparation de 3 s, pour que les autres voient son marin).
- **Configuration** : en ligne, celle de la Rencontre (`mode`, 8 camps, `ctl`) ; carrière, `config.niv` (1 à 20 : marins présents, équipes, manches, durée, vitesse, nouveautés, niveau des robots) ; partie libre, `config.mode` et `config.niveau`.
- `fin(etat)` : `gagnant` = l'équipe en tête (−1 à égalité) ; géant : 0 (victoire) ou −1 ; `scores` (un par camp), `equipes`, `raison`.

## 5. Contrôles

- `node scripts/tester-tempete-de-cocos.mjs` (dans `validate.yml`) : données des 20 niveaux, jugement d'un geste (fenêtres, futur et passé, double geste), renvois et canon, chaque niveau joué jusqu'au bout par des robots (victoire possible, étoiles atteignables), robots plus forts aux niveaux élevés.
- `node scripts/tester-temps-reel.mjs tempete-de-cocos` : déterminisme, rejeu, reprise, modes, robots (difficile contre facile…), équité, Worker.
- Contrôles du site : `validate-games --jouer`, `tester-sauvegarde`, `check-i18n`, `regles-seo`, `verifier-seo`, `controle-taxonomie`, `apercus-jeu`.

## 6. État et mesures

À remplir en fin de chantier.
