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

### Deuxième demande (17 décembre 2026, après la mise en ligne)

« Le jeu est trop difficile » : trois difficultés, surtout pour le multijoueur, le niveau actuel devenant « Difficile » ; un mode « joueurs contre le PC » ; créer une partie et la rejoindre avec un code, **ou sans code** : le prochain qui arrive entre dans une salle d'attente, et c'est le créateur qui lance la partie.

| Sujet | Décision (liste à cocher) |
| --- | --- |
| Joueurs contre le PC | **Survie contre des vagues** : les joueurs, ensemble, contre des vagues de robots de plus en plus nombreuses |
| Difficulté | **Seulement les robots** : les règles ne changent pas (vie, dégâts, durée), seuls les robots sont plus ou moins forts ; Facile, Moyen, Difficile (= les robots du jeu publié) |
| Missions seules | **Inchangées** (vérifié : mêmes états, tick par tick, avant et après) |
| Partie rapide (18 décembre) | **Difficultés mélangées** : le premier pilote arrivé fixe celle des robots (pas de séparation par difficulté sur le serveur commun) |
| Départ du créateur (18 décembre) | **Le joueur arrivé juste après lui devient le créateur** ; seul le créateur lance la partie |
| Moyen par défaut, manches libres un cran plus faciles (18 décembre) | **Gardés** (choix de Claude validés) |
| « Rejoindre une partie » sans code | **Place automatique** : le joueur entre dans la plus ancienne partie ouverte qui a une place, quels que soient son mode et sa difficulté (la salle les lui montre) ; aucune partie ouverte : un message, et « Créer une partie » mis en avant |

## 2. Choix de Claude (à relire)

| Sujet | Choix | Raison |
| --- | --- | --- |
| Catalogue | genre `arcade` (le tir y est rangé), univers `vehicules`, âge `7+`, `"temps_reel": true`, `"places": 8` | listes fermées de `public/taxonomie.js` |
| Rythme | tick de 50 ms, délai d'entrée d'un tick (comme Le Dernier Sas) | un jeu d'adresse demande une réponse rapide |
| État | **entièrement entier** : positions en 1/16 de pixel du monde, angles en 64 directions (tables du moteur) | règle du moteur, triche de position impossible |
| Ordres | seulement des **changements** : direction de la manette (64 directions) et force (0 à 4), tir tenu ou relâché, bonus | peu de messages : 8 joueurs en relais restent sous la limite du Duel |
| Ton propre hélico | dessiné entre les deux derniers ticks (interpolation), **sans prédiction** dans cette première version | à juger sur de vrais téléphones ; la prédiction reste une piste |
| Robots | `bot()` du contrat : ils envoient les mêmes ordres qu'un joueur (direction, tir, bonus) | même équité ; un joueur parti est remplacé sur-le-champ |
| Arènes | **6 arènes**, 2 par environnement (glace : Crevasse, Palais de givre ; orage : Archipel, Tour des vents ; volcan : Cratère, Forge), symétriques gauche-droite, 8 points de départ | équité des places ; la grille de roche est dans un cache hors de l'état (indexé par l'arène) |
| Dangers | glace : **stalactites** qui tombent quand on tire dessus ; orage : **éclairs** annoncés et **rafales** ; volcan : **geysers de lave** annoncés et **courants chauds** qui soulèvent | un danger propre à chaque environnement, toujours annoncé à l'avance |
| Réapparition | 3 s après avoir été abattu, au point de départ le plus éloigné des adversaires, avec 2 s de bouclier | pas d'adversaire qui attend au point de départ |
| Égalités | plus d'abattus, puis moins de chutes, puis plus de dégâts infligés | presque jamais d'égalité (le contrôle d'équité en a besoin) |
| Abattu par la roche | aucun point perdu ; l'abattu compte pour le dernier qui l'a touché depuis moins de 4 s | on ne punit pas l'apprentissage du pilotage |
| Noms | couleurs seulement (Rouge, Bleu, Jaune, Vert, Violet, Orange, Rose, Turquoise) ; « Toi » au-dessus de son propre hélico | le moteur ne transporte pas les pseudos ; robots cachés |
| Solo | parties locales du même moteur (`partie.local`) avec `config.mission` | une seule simulation pour tout |
| Difficulté par défaut | **Moyen** pour un nouveau joueur (le choix est gardé dans la sauvegarde, `rr.niveau`) ; le niveau gardé des manches libres (1 à 3) reste le même chiffre, mais chacun y est un cran plus facile qu'avant (Difficile = les robots en ligne du jeu publié ; l'ancien niveau 3 des manches libres ne sert plus qu'aux missions) | le niveau publié est jugé trop dur |
| Profils des robots | difficulté 1, 2, 3 = profils 0, 1, 2 (facile, moyen, difficile du jeu publié) ; les missions gardent leurs profils (1 à 3) ; un robot allié est au moins moyen | ne rien changer aux missions ; un allié trop faible gâcherait la Survie |
| Partie rapide | difficultés mélangées, celle du premier pilote arrivé (décision du propriétaire, 18 décembre) ; la salle n'affiche que le mode ; au début de la partie, « Difficulté de la partie : … (celle du premier pilote arrivé) » quand elle diffère du choix du joueur | on sait contre quels robots on joue |
| Survie | 1 à 4 pilotes d'une même équipe, places libres tenues par des robots alliés ; vagues de plus en plus grosses, un **chef** toutes les 5 vagues, une autre arène toutes les 3 vagues ; chaque pilote a **3 hélicos**, +1 par vague gagnée (5 au plus) ; un pilote tombé revient à la vague suivante ; la partie finit quand toute l'équipe est tombée | partie courte (2 à 4 minutes) qui monte en tension ; personne n'attend longtemps |
| Ennemis de la Survie | hélicos **violets** (le chef reste gris), nommés « Robot ennemi » | on reconnaît tout de suite les alliés (couleurs du jeu) et les ennemis |
| Record | meilleure vague par difficulté, gardée dans la sauvegarde (`rr.records`), montrée sous les choix et au bilan | une raison de rejouer |
| Partie créée | « Ouverte à tous » (on peut aussi donner le code) ou « Privée, avec un code » ; le créateur choisit le mode et la difficulté ; **lui seul la lance**, même complète ; s'il s'en va, le joueur arrivé juste après lui devient le créateur (décision du propriétaire, 18 décembre) et lit « Le créateur est parti : c'est toi qui lances la partie maintenant. » ; « Le créateur a fermé la partie. » ne sert plus qu'avec un ancien serveur | « la partie est lancée par le créateur » |
| Rejouer ensemble | après une partie créée, le premier qui touche « Rejouer » rouvre la salle avec le même code et en devient le créateur ; les autres entrent dans sa salle | pas de nouveau code à se redonner |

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

**Difficulté** (en ligne et contre des robots) : Facile, Moyen ou Difficile, choisie sur l'écran « Partie en ligne ». Seuls les robots changent : ils visent, réagissent et se méfient plus ou moins.

**Survie** (en ligne de 1 à 4, ou seul contre des robots) : l'équipe tient contre des vagues de robots ennemis violets. Chaque vague en amène plus que la précédente, avec un chef toutes les 5 vagues ; l'arène change toutes les 3 vagues. Chaque pilote a 3 hélicos et en gagne un par vague tenue (5 au plus) ; un pilote tombé revient à la vague suivante si l'équipe tient. Le bilan donne la vague atteinte, les ennemis abattus et le record de la difficulté.

**Parties créées** : « Créer une partie » (mode et difficulté choisis par le créateur), ouverte à tous ou avec un code. « Rejoindre une partie » place le joueur dans la plus ancienne partie ouverte qui a une place ; « Rejoindre avec un code » dans celle de ce code. Dans la salle d'attente, chacun voit le mode, la difficulté, les places prises et le code ; seul le créateur a le bouton « Lancer » (dès 2 pilotes, robots aux places libres).

**Solo, 20 niveaux** : une tournée des 6 arènes. Objectifs : traverser des anneaux, crever des ballons, gagner la manche, abattre un nombre d'adversaires, survivre, vaincre un chef (gros hélico à roquettes) et son escorte. Robots de 1 à 7, de plus en plus forts. Chaque niveau a 3 étoiles (l'objectif, puis deux défis), soit 60 étoiles en tout. On peut aussi faire des manches libres contre des robots.

## 4. Architecture

```text
games/rotors-rivaux/index.html      (assemblé par sources/rotors-rivaux/assembler.mjs)
├─ jel-i18n-textes, jel-i18n, jel-sauvegarde, jel-tr     modules communs (i18n-jeu.mjs)
├─ jel-sim     sources/rotors-rivaux/sim/*.js : arènes, physique, tirs, bonus, dangers, manches, missions, robots (état ENTIER)
└─ script du jeu
   ├─ jeu/10-base.js      outils, icônes, sauvegarde, progression (RR)
   ├─ jeu/20-arene.js     décor des arènes (fond, roche, ambiance des trois environnements)
   ├─ jeu/22-objets.js    hélicos, balles, anneaux, ballons, geysers
   ├─ jeu/24-effets.js    explosions, étincelles, fumée, confettis
   ├─ jeu/26-rendu.js     scène d'une image (état interpolé entre deux ticks)
   ├─ jeu/28-affiche.js   affiche (JEL_AFFICHE)
   ├─ jeu/40-son.js       sons et musiques (Web Audio)
   ├─ jeu/50-partie.js    partie en cours : commandes, interpolation, caméra, radar, bandeau, vitrine des menus
   ├─ jeu/60-menus.js     titre, missions, en ligne (salon, code), bilan, options, pause
   └─ jeu/90-fin.js       démarrage, images du jeu (JEL_APERCU)
```

- Ordres : `PILOTER [1, dir, force]` (dir 0 à 64, 0 = lâché ; force 0 à 4), `TIRER [2, 0|1]` (tenu ou relâché), `BONUS [3]` (roquette ou mine).
- `bot()` : tous les 2 ticks (100 ms) par robot. Pour chaque cible, le robot calcule un chemin sur une grille grossière (cache par arène, champ de distance calculé à la demande), anticipe la position de la cible et évite la roche (regard en avant). Il ramasse les bonus et recule quand il a peu de vie. Trois niveaux : réaction, précision, prudence.
- Modes en ligne : `duel` (2 camps, premier mode : celui d'une recherche qui n'en précise aucun), `melee` (8 camps, chacun pour soi), `melee4` (4 camps) et `survie` (4 camps d'une même équipe, `survie: 1`). Sans `config.camps` (duels de contrôle), le nombre d'hélicos est celui de `config.ctl`. La partie rapide mélange les difficultés : le premier arrivé fixe celle des robots.
- Survie (`sim/20-regles.js`, section « Survie ») : `preparerSurvie` ajoute 8 places d'ennemis (`h.en = 1`) après les `e.nc` camps des joueurs ; état `e.sv` = `{ v: vague, df: difficulté, ech: échelle (joueurs), r: ennemis à faire venir, ch: chef à faire venir, t: pause, sp: prochaine arrivée, k: abattus }` ; réglages `SV_*` de `sim/00-base.js` (ennemis en même temps, hélicos au départ et au plus, pause, intervalle des arrivées, chef, bonus du chef, arène). Événements `EV.VAGUE` (vague, ennemis, chef) et `EV.VAGUE_FIN`. Profil des ennemis : difficulté et vague (`profilEnnemi`).
- Parties créées : paramètres `creer=1&chef=1[&ouvert=1]` (créateur), `salon=<code>` (avec le code) ou `rejoindre=1` (sans code) de la Rencontre (`docs/cadrage-temps-reel.md`, section 25) ; le jeu lit le mode, la difficulté, le code, l'ouverture et `chef` dans l'annonce d'attente que le lanceur lui fait suivre (`chef` : le joueur qui prend la main au départ du créateur voit « Lancer »).

### Interface : ce que les contrôles du site attendent

| Élément | Rôle |
| --- | --- |
| `[data-tr="jouer"]` | écran titre → écran « Partie en ligne » |
| `[data-act="trMode"][data-v="melee"\|"melee4"\|"duel"\|"survie"]`, `[data-act="trNiveau"][data-v="1"\|"2"\|"3"]` | choix du mode et de la difficulté, sur l'écran « Partie en ligne » |
| `[data-tr="chercher"]` | partie rapide (lance `partie.chercher`) |
| `[data-tr="creer"]` → écran `#creer` (`#creerOuverte`, `#creerPrivee`) | créer une partie |
| `[data-tr="entrer"]` | rejoindre une partie ouverte, sans code ; `#trMessage` : « aucune partie ouverte », « partie fermée par son créateur » |
| `[data-tr="rejoindre"]`, `[data-touche]`, `#trCode`, `#trCodeMessage` | rejoindre avec un code |
| `#trInfos` | mode et difficulté de la salle (partie rapide : le mode seul) |
| `#trJoueurs`, `#trLancer` (classe `cache` tant qu'on est seul) | salon d'attente |
| `#reseau` (classe `cache` quand tout va bien), `#reseauTexte` | bandeau de réseau |
| `[data-tr="robot"]` | jouer tout de suite avec des robots |
| `#b-pause`, `#b-accueil` | pause, quitter la partie |

Règles de l'interface : ordres comparés à l'état (`etat.h[camp]`), au plus un PILOTER par tick, tir relâché quand la page perd le focus ; événements lus une seule fois par `tk` (curseur remis à zéro au début d'une partie et à chaque instantané) ; bilan déclenché par l'événement `fin` du moteur ; aucun texte dessiné dans le canvas (tout passe par `T()` dans le DOM) ; contour de la roche tiré de la grille de collision (`arene(i).g`), pas de `rocheBrute`.
- `fin()` : `{ gagnant, scores, equipes, raison }` ; en mission, en plus : `mission`, `etoiles` ; en survie : `gagnant: -1`, `raison: 'survie'`, `vague`, `abattus`, `niveau`, `classement`.

## 5. Contrôles

- `node scripts/tester-rotors-rivaux.mjs` (dans `validate.yml`) : 6 arènes sans défaut (tous les points de départ libres et reliés entre eux, symétrie), 20 missions qui finissent, missions gagnables par un robot à la place du joueur, modes (difficulté des robots, Survie jusqu'au bout, arène toutes les 3 vagues, plus de vagues en facile qu'en difficile, rejeu), textes.
- `node scripts/tester-temps-reel.mjs rotors-rivaux` : déterminisme, rejeu, reprise, robots (le difficile bat le facile), équité, Worker.
- Contrôles du site : `validate-games --jouer`, `tester-sauvegarde`, `check-i18n`, `regles-seo`, `verifier-seo`, `controle-taxonomie`.

## 6. Plan (d'une traite)

1. Simulation, arènes, robots, missions ; outils Node ; test dédié.
2. Interface : dessin, commandes, interpolation, caméra, radar, HUD, sons.
3. Menus : niveaux, en ligne et salon, bilan.
4. Textes (5 langues), affiche, images du jeu, fiche, référencement.
5. Contrôles, politique de confidentialité, documentation, pull request, fusion (après Qui a jeté le sort ?).

## 7. État et mesures

Fait le 17 décembre 2026 (branche `rotors-rivaux`), d'une traite, sans validation intermédiaire (demande du propriétaire). Jeu assemblé : 354 Ko, `version` 1, 20 niveaux, 60 étoiles, 8 places, 190 clés de texte dans les 5 langues (titres : Rotors Rivaux, Rival Rotors, Rotores Rivales, Rotores Rivais, Rotor-Rivalen).

**Simulation** (outil `node sources/rotors-rivaux/outils/sim.mjs`) :
- duels entre robots (16 parties de 3 manches) : le difficile bat le facile et le moyen à 100 %, le moyen bat le facile à 100 % ; environ 30 abattus et 20 à 30 chocs contre la roche par partie ; équité 9 sur 16 (`tester-temps-reel.mjs` : 26 sur 50) ;
- 0,02 à 0,05 ms de calcul par tick (de 2 à 8 hélicos), instantané de 1 à 3 Ko.

**Missions jouées par un robot à la place du joueur** (12 parties par mission, robot moyen puis robot difficile) :

| Missions | Robot moyen | Robot difficile |
| --- | --- | --- |
| 1 à 7 (glace, apprentissage) | 8 à 12 sur 12 | 11 à 12 sur 12 |
| 8 à 14 (orage) | 3 à 12 sur 12 | 6 à 12 sur 12 |
| 15 à 20 (volcan) | 0 à 12 sur 12 | 5 à 12 sur 12 |

Les plus dures sont les missions 9 (gagner une manche contre 3 robots moyens, 6 sur 12) et 19 (finir dans les 3 premiers à 8, 5 sur 12). Mission 18 (survie dans la Forge) réglée en fin de chantier : un robot fort et un faible au lieu de fort + moyen, 6 hélicos au lieu de 5 (12 sur 12 pour le robot difficile, 4 sur 12 pour le moyen, comme la mission 10). Une des caisses de la Forge a été déplacée de `[880, 1040]` à `[840, 990]` : collée à la roche, elle était hors de portée des robots.

**Contrôles passés** : `tester-rotors-rivaux.mjs` (arènes, 20 missions, modes, textes), `tester-temps-reel.mjs rotors-rivaux` complet avec `--navigateur` (robot en 15 s, hors ligne, pair-à-pair et relais, coupures, `melee4` lancé à 2), le test 8 du même script lancé sur ce jeu (partie privée à 3 par code de salon), `validate-games --jouer` (99 % de la largeur sur ordinateur), `tester-sauvegarde`, `check-i18n` (Edge), `regles-seo`, `verifier-seo`, `controle-taxonomie` ; affiche (luminosité 69, contraste 51) et images du jeu (glace en ligne à 8, mission 12 sous l'orage, mission 20 sur ordinateur).

**Reste** (propriétaire) : essai sur de vrais téléphones, seul puis à plusieurs (sensation sans prédiction, lisibilité de la manette, difficulté réelle pour un enfant de 7 ans) ; le Worker se redéploie seul à la fusion (`multijoueur.yml`). Pistes : prédiction de son propre hélico si le délai gêne, pseudos des joueurs (le moteur ne les transporte pas).

### Version 2 : difficulté, Survie, parties créées (17 décembre 2026)

Branche `rotors-difficulte-survie`, `version` 2, 225 clés de texte dans les 5 langues.

- **Missions inchangées** : empreinte de l'état des 20 missions (plusieurs graines, robots à la place du joueur) identique avant et après.
- **Survie, robots à la place des 4 pilotes** (`tester-rotors-rivaux.mjs`, 4 graines par difficulté) : facile 8 à 11 vagues, moyen 6 à 7, difficile 5 ; une partie dure 2 à 4 minutes. Avec 1 vrai joueur (joué par un robot moyen) et 3 alliés : environ 9, 6 et 5 vagues.
- **Robots** (`tester-temps-reel.mjs`) : le difficile bat le facile à 100 %, le moyen bat le facile à 90 %.
- **Rencontre** (Worker avec de faux Durable Objects) : partie ouverte rejointe sans code et avec le code, dans le mode et la difficulté du créateur ; un autre que le créateur ne peut pas la lancer ; complète, elle attend son créateur et refuse un joueur de plus ; le créateur parti, le joueur arrivé juste après lui prend la main (mêmes mode et difficulté) et lui seul la lance ; partie rapide : difficultés mélangées, celle du premier arrivé ; une partie privée n'est jamais proposée sans code.
