# « Rotors Rivaux » — cadrage (combat d'hélicoptères, 2 à 8 joueurs, temps réel)

> Demande du propriétaire du 17 décembre 2026 : un jeu multijoueur où chaque joueur pilote un hélicoptère dans une arène de roche et abat les autres, jusqu'à 8 joueurs, avec un mode solo de 20 niveaux. Il est inspiré d'un mini-jeu de party game (hélicoptères dans des grottes, réapparition, le plus d'abattus gagne la manche) dont le propriétaire a montré une capture.
> **Jeu original** : on ne reprend que la mécanique du genre. Ni le nom, ni la disposition des cartes, ni le style graphique, ni les personnages, ni les sons ne viennent du jeu d'origine. Arènes, dessins, règles des bonus, dangers et niveaux sont propres à Rotors Rivaux.
> À lire avec `docs/cadrage-temps-reel.md` (moteur temps réel, sections 5, 16, 17, 21 et 22), `CONSIGNES-JEU.md` et `CLAUDE.md`.
> Sources du jeu : `sources/rotors-rivaux/`. Ne jamais modifier `games/rotors-rivaux/index.html` à la main : lancer `node sources/rotors-rivaux/assembler.mjs`, puis `node scripts/tester-rotors-rivaux.mjs`.

## 1. Décisions du propriétaire (17 décembre 2026, listes à cocher)

| Sujet | Décision |
| --- | --- |
| Tirs entre joueurs | **Moteur temps réel actuel**, comme Serpentin. Les tirs sont de vrais projectiles visibles et l'hélicoptère a de l'inertie. En ligne, il y a 0,1 à 0,2 s entre le geste et l'action. Rien ne change au serveur et on reste dans le plan gratuit. Triche possible avec les outils de développement (comme tous les jeux temps réel). |
| Arènes | **Grottes de glace**, **Îles dans l'orage**, **Cœur du volcan** (la grotte aux cristaux est écartée) |
| Caméra | **Caméra qui suit + radar** : l'arène est plus grande que l'écran |
| Écran | **Portrait et paysage**, sans dérogation : la caméra s'adapte |
| Partie en ligne | **3 manches de 1 min 30**, avec réapparition. Le plus d'abattus gagne la manche, les points s'additionnent sur les 3 manches, avec une arène différente à chaque manche |
| Solo | **Tournée d'arènes à défis** : 20 niveaux, 3 étoiles chacun, objectifs variés |
| Âge et ton | **7+, dessin animé** : hélicoptères colorés façon jouets, tirs lumineux. Un hélico abattu part en fumée et son pilote s'éjecte en parachute : personne ne meurt |
| Armes | **Canon + bonus à ramasser** : canon illimité qui chauffe, caisses de bonus (roquettes, tir triple, bouclier, turbo, mines) |
| Commandes du téléphone | **Manette virtuelle + bouton Tir** ; au clavier : flèches ou ZQSD + Espace |
| Robots en ligne | **Cachés jusqu'au bilan** : rien ne distingue un robot pendant la manche (couleurs seulement), tout est révélé au bilan |
| Parties en ligne | **Partie rapide + partie privée par code**, avec un salon qui reste ouvert entre deux parties (comme Qui a jeté le sort ?) |
| Roche | **Rebond + petits dégâts** |
| Titre | **Rotors Rivaux** (`rotors-rivaux`) |
| Déblocages | **Rien à débloquer** : un hélico par couleur |
| Branche | Dossier de travail à part, partant de `main` ; la pull request passe **après** celle de Qui a jeté le sort ; **Claude fusionne** dès que tous les contrôles sont verts |

Consigne de méthode : toutes les questions au début, puis le jeu développé d'une traite jusqu'au bout.

## 2. Choix de Claude (à relire)

| Sujet | Choix | Raison |
| --- | --- | --- |
| Catalogue | genre `arcade` (le tir y est rangé), univers `vehicules`, âge `7+`, `"temps_reel": true`, `"places": 8` | listes fermées de `public/taxonomie.js` |
| Rythme | tick de 50 ms, délai d'entrée d'un tick (comme Le Dernier Sas) | un jeu d'adresse demande une réponse rapide |
| État | **entièrement entier** : positions en 1/16 de pixel du monde, angles en 64 directions (tables du moteur) | règle du moteur, triche de position impossible |
| Ordres | seulement des **changements** : direction de la manette (64 directions) et force (0 à 4), tir tenu ou relâché, bonus | peu de messages : 8 joueurs en relais restent sous la limite du Duel |
| Ton propre hélico | **prédit** sur l'appareil (même physique, appliquée aux ordres pas encore joués), puis recalé en douceur | le retard du réseau ne se sent pas sur son propre pilotage |
| Robots | `bot()` du contrat : ils envoient les mêmes ordres qu'un joueur (direction, tir, bonus) | même équité ; un joueur parti est remplacé sur-le-champ |
| Arènes | **6 arènes**, 2 par environnement (glace : Crevasse, Palais de givre ; orage : Archipel, Tour des vents ; volcan : Cratère, Forge), symétriques gauche-droite, 8 points de départ | équité des places ; la grille de roche est dans un cache hors de l'état (indexé par l'arène) |
| Dangers | glace : **stalactites** qui tombent quand on tire dessus ; orage : **éclairs** annoncés et **rafales** ; volcan : **geysers de lave** annoncés et **courants chauds** qui soulèvent | un danger propre à chaque environnement, toujours annoncé à l'avance |
| Réapparition | 3 s après avoir été abattu, au point de départ le plus éloigné des adversaires, avec 2 s de bouclier | pas d'adversaire qui attend au point de départ |
| Égalités | plus d'abattus, puis moins de chutes, puis plus de dégâts infligés | presque jamais d'égalité (le contrôle d'équité en a besoin) |
| Abattu par la roche | aucun point perdu ; l'abattu compte pour le dernier qui l'a touché depuis moins de 4 s | on ne punit pas l'apprentissage du pilotage |
| Noms | couleurs seulement (Rouge, Bleu, Jaune, Vert, Violet, Orange, Rose, Turquoise) ; « Toi » au-dessus de son propre hélico | le moteur ne transporte pas les pseudos ; robots cachés |
| Solo | parties locales du même moteur (`partie.local`) avec `config.mission` | une seule simulation pour tout |

## 3. Le jeu

**En ligne** : 8 hélicos, les places libres sont tenues par des robots. Chaque manche dure 90 s, avec une arène différente à chaque fois. Après 3 manches, le bilan donne les points de chacun, désigne le vainqueur et révèle les robots.

**Pilotage** : la manette pousse l'hélico dans sa direction et il ralentit tout seul. Le nez suit le côté où l'on va. Le canon tire droit devant, un peu vers le haut ou le bas selon que l'hélico monte ou descend. Tir tenu : une balle toutes les 150 ms. Le canon chauffe et doit refroidir s'il surchauffe.

**Vie** : 8 points. Une balle enlève 1 point. Toucher la roche fait rebondir et enlève 1 point (pas plus d'une fois par demi-seconde).

**Bonus** (caisses qui apparaissent dans l'arène, 3 au plus à la fois) :

| Bonus | Effet |
| --- | --- |
| Roquettes | 3 tirs lents, 4 points, petite explosion (bouton Bonus) |
| Tir triple | 8 s : trois balles en éventail |
| Bouclier | absorbe 4 points ou dure 8 s |
| Turbo | 6 s : vitesse × 1,5 |
| Mines | 2 mines lâchées derrière soi, armées au bout d'une seconde, 5 points |

**Solo, 20 niveaux** : une tournée des 6 arènes. Objectifs : traverser des anneaux, crever des ballons, gagner la manche, abattre un nombre d'adversaires, survivre, vaincre un chef (gros hélico à roquettes) et son escorte. Robots de 1 à 7, de plus en plus forts. Chaque niveau a 3 étoiles (l'objectif, puis deux défis), soit 60 étoiles en tout. On peut aussi faire des manches libres contre des robots.

## 4. Architecture

```text
games/rotors-rivaux/index.html      (assemblé par sources/rotors-rivaux/assembler.mjs)
├─ jel-i18n-textes, jel-i18n, jel-sauvegarde, jel-tr     modules communs (i18n-jeu.mjs)
├─ jel-sim     sources/rotors-rivaux/sim/*.js : arènes, physique, tirs, bonus, dangers, manches, missions, robots (état ENTIER)
└─ script du jeu
   ├─ jeu/10-base.js      outils, sauvegarde, progression (RR)
   ├─ jeu/20-dessin.js    hélicos, décor des arènes, effets, icônes, affiche
   ├─ jeu/40-son.js       sons et musiques (Web Audio)
   ├─ jeu/50-partie.js    partie en cours : commandes, prédiction, caméra, radar, HUD
   ├─ jeu/60-menus.js     titre, niveaux, en ligne (salon), bilan, options
   └─ jeu/90-fin.js       démarrage, affiche, images du jeu
```

- Ordres : `PILOTER [1, dir, force]` (dir 0 à 64, 0 = lâché ; force 0 à 4), `TIRER [2, 0|1]` (tenu ou relâché), `BONUS [3]` (roquette ou mine).
- `bot()` : tous les 2 ticks (100 ms) par robot. Pour chaque cible, le robot calcule un chemin sur une grille grossière (cache par arène, champ de distance calculé à la demande), anticipe la position de la cible et évite la roche (regard en avant). Il ramasse les bonus et recule quand il a peu de vie. Trois niveaux : réaction, précision, prudence.
- Mode en ligne unique `melee` (8 camps, chacun pour soi). Sans `config.camps` (duels de contrôle), le nombre d'hélicos est celui de `config.ctl`.
- `fin()` : `{ gagnant, scores, equipes, raison }` ; en mission, en plus : `mission`, `etoiles`.

## 5. Contrôles

- `node scripts/tester-rotors-rivaux.mjs` (dans `validate.yml`) : 6 arènes sans défaut (tous les points de départ libres et reliés entre eux, symétrie), 20 missions qui finissent, missions gagnables par un robot à la place du joueur, textes.
- `node scripts/tester-temps-reel.mjs rotors-rivaux` : déterminisme, rejeu, reprise, robots (le difficile bat le facile), équité, Worker.
- Contrôles du site : `validate-games --jouer`, `tester-sauvegarde`, `check-i18n`, `regles-seo`, `verifier-seo`, `controle-taxonomie`.

## 6. Plan (d'une traite)

1. Simulation, arènes, robots, missions ; outils Node ; test dédié.
2. Interface : dessin, commandes, prédiction, caméra, radar, HUD, sons.
3. Menus : niveaux, en ligne et salon, bilan.
4. Textes (5 langues), affiche, images du jeu, fiche, référencement.
5. Contrôles, politique de confidentialité, documentation, pull request, fusion (après Qui a jeté le sort ?).

## 7. État et mesures

À remplir en fin de chantier.
