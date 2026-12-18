# « Qui a jeté le sort ? » — cadrage (jeu de l'imposteur à l'Académie de magie, 4 à 8 personnages, temps réel)

> Cahier des charges du propriétaire collé le 11 décembre 2026 (« Jeu de l'imposteur », jeu de déduction sociale en 2D vue de dessus, en temps réel). Il demandait une étape zéro (étude, questions, cadrage) ; le propriétaire a ensuite demandé : « toutes les questions au début, puis le jeu d'une traite jusqu'au bout ».
> À lire avec `docs/cadrage-temps-reel.md` (moteur temps réel, sections 5, 16, 17, 20 et 21), `CONSIGNES-JEU.md` et `CLAUDE.md`.
> Sources du jeu : `sources/qui-a-jete-le-sort/` ; ne jamais modifier `games/qui-a-jete-le-sort/index.html` à la main (`node sources/qui-a-jete-le-sort/assembler.mjs`, puis `node scripts/tester-qui-a-jete-le-sort.mjs`).
> On ne reprend que les mécaniques du genre (rôles secrets, tâches, réunions, vote) : aucun nom, personnage, carte, son ni texte d'un jeu existant.

## 1. Décisions du propriétaire (11 et 12 décembre 2026, listes à cocher)

| Sujet | Décision |
| --- | --- |
| Univers | **Académie de magie** : apprentis sorciers à grand chapeau pointu ; l'imposteur est un **farfadet déguisé** ; l'élimination est une **transformation en grenouille** (pouf de fumée, la grenouille garde le chapeau) ; les conduits sont des **miroirs magiques** |
| Titre | **Qui a jeté le sort ?** (`qui-a-jete-le-sort`). Le jeu « Imposteur » (Pompons, cartes) existe déjà au catalogue : rien de commun |
| Rôles secrets et triche | **Lockstep accepté** (option A) : le moteur temps réel actuel, sans serveur arbitre. Un joueur qui ouvre les outils de développement d'un ordinateur peut lire les rôles |
| Places | **8** (maximum du moteur), 4 à 8 personnages par partie |
| Robots | **Cachés pendant la partie** : le salon dit « 3 joueurs + 5 robots », rien ne distingue un robot en jeu, tout est révélé au bilan |
| Âge | **7+** |
| Parties en ligne | **Partie rapide** (inconnus) **et partie privée** par code, dès le lancement |
| Débat | **Phrases toutes faites à boutons**, conformes à la règle « aucun chat » (liste fermée, précédent : signaux de Marmoria) ; phrase ajoutée à la politique de confidentialité |
| Rôles spéciaux | **Dès la v1, en option** (désactivés par défaut ; jamais en partie rapide) |
| Durée | **6 à 10 minutes** (débat 45 s, vote 25 s ; arrêt forcé à 14 minutes, aux points) ; cache-cache : 3 à 5 minutes |
| Budget Cloudflare | **Rester gratuit** : garde-fous du Budget inchangés |
| Catalogue | genre `strategie`, genre secondaire `aventure`, univers `fantasy` |
| Identité | **Couleurs seulement** (« Rouge », « Bleu »…) : ni pseudo ni « Joueur 2 ». Pseudos et bouton « Rejoindre » : plus tard, pour tous les jeux temps réel d'un coup |
| Salon entre deux parties | **Sans toucher au serveur** (section 5) |
| Fusion | D'abord « par Claude, dès que tous les contrôles sont verts » ; remplacé le 17 décembre 2026 par la consigne du propriétaire : **aucune fusion sans son accord écrit** |

Rappels du cahier des charges qui restent décidés : robots à toute place vide ; les vrais joueurs ne remplacent les robots qu'**au début** d'une partie ; un joueur qui part est remplacé par un robot qui garde son rôle ; élimination sans violence ; aucun texte à taper ; jouable entièrement hors ligne ; les limites de niveaux et de taille du site ne sont pas un plafond pour ce jeu (les minimums restent obligatoires).

## 2. Étude préalable (sujets 0.3 du cahier des charges)

Ce qui est **sûr** est lu dans le code ou mesuré ; ce qui est **supposé** est dit tel.

### 2.1 Information cachée et moteur temps réel

- Sûr : `jel-tr` est un lockstep ; chaque appareil (et le Duel en relais) fait tourner toute la simulation ; les rôles sont dans l'état (`docs/cadrage-temps-reel.md`, section 11, point 6).
- Option A (retenue) : rôles dans l'état, cachés par l'affichage. Coût : aucun changement du moteur, du lanceur ni du Worker. Risque : triche possible avec les outils de développement d'un ordinateur.
- Option B (écartée) : serveur arbitre. Toutes les parties seraient relayées : 75 à 90 Go-s pour 10 à 12 minutes, soit environ 50 parties en ligne par jour **au total** dans le budget actuel (`BUDGET_RELAIS_GOS` 6 000, refus à 80 %), ou le plan payant ; nouveau mode de moteur à écrire dans le Worker ; le solo hors ligne resterait à faire à part.
- Option C (écartée) : secrets distribués à part (chaque appareil ne recevrait que son rôle). Elle casse le principe du moteur : la simulation ne serait plus la même partout, ni rejouable, ni reprise par un robot ou par le Duel.

### 2.2 Places et tenue du réseau

- Sûr : `CAMPS_MAX = 8` (moteur), `places` de 2 à 8 accepté par `validate-games.mjs`, `build-catalog.mjs`, `pages-seo.mjs` ; un Duel relayé est **un seul** Durable Object quel que soit le nombre de joueurs (150 Go-s réservés, le reste rendu à la fin).
- Supposé : à 8 vrais joueurs, le pair-à-pair en étoile (7 liens à ouvrir en 5 s, sans TURN) échouera souvent sur réseau mobile ; le relais sera le cas courant des grandes tablées. L'usage attendu (famille dans la même pièce, même wifi) est le cas favorable.
- Requêtes (le Budget ne compte que la durée) : le jeu n'envoie **que des changements de direction et des actions** (section 4), jamais sa position en continu. Estimé : 1 à 2 ordres par seconde et par joueur qui marche, rien pendant les réunions ; soit 200 à 400 requêtes Durable Objects pour une partie relayée de 10 minutes à 8 vrais joueurs (hachages compris), loin des 100 000 par jour.
- Estimé par jour (plan gratuit) : environ 50 parties relayées de 10 à 12 minutes (budget partagé avec les autres jeux temps réel) ; pair-à-pair : des milliers ; contre les robots : sans limite.
- 10 places : écarté (moteur, lanceur et Worker à modifier, moteur à recopier dans 6 jeux).

### 2.3 Salon et remplacement des robots

- Sûr : la Rencontre réunit par ordre d'arrivée, connaît les codes de salon (`salon-inconnu`, `salon-pris`), lance à partir de 2 joueurs, ferme les connexions au départ de la partie et **n'écrit rien**. Les vrais joueurs sont fixés à la création du Duel : personne n'entre en cours de partie (c'est exactement la règle voulue).
- Manque : un salon qui reste ouvert entre deux parties. Solution retenue, côté jeu seulement (section 5).

### 2.4 Débat sans message libre

Phrases bâties par boutons (famille de phrase, puis couleur, salle ou tâche) : seuls des **numéros** circulent (ordre `DIRE`), chaque appareil écrit la phrase dans sa langue. Liste fermée : aucun mot tapé, aucune information personnelle possible. Nombre limité par joueur et par réunion. Conforme à la règle du site (décision du propriétaire), comme les signaux fixes de Marmoria.

### 2.5 Robots qui déduisent et mentent

Le plus gros risque du jeu. Principes : la **mémoire de chaque personnage** (qui il a vu, où, quand ; preuves ; soupçons ; ce qui s'est dit) est tenue par la simulation pour **tous** les camps, humains compris : un robot qui remplace un joueur parti hérite de ce que son personnage a vu. Les robots parlent avec les mêmes phrases que les joueurs et lisent celles des autres. Trois niveaux, trois profils (prudent, agressif, suiveur). Équilibre mesuré en parties entre robots (section 9).

Deux conduites des farfadets robots de niveau normal et fort, ajoutées le 18 décembre 2026 d'après les mesures : ils ne « finissent » plus une fausse tâche sous les yeux d'un apprenti (la barre des tâches ne bougerait pas, et tous les témoins les soupçonnaient : c'était leur principal faux pas) ; un farfadet seul attend d'être tranquille (aucun autre apprenti croisé depuis 6 s) avant de jeter un sort, et signale plus souvent lui-même la grenouille. Les robots faciles gardent leurs maladresses.

### 2.6 Téléphone à 8

Canvas 2D ; décor dessiné une fois dans une image hors écran ; champ de vision par lancer de rayons sur la grille (180 rayons) ; 8 personnages et quelques effets : léger. Portrait **et** paysage (aucune dérogation). Réunion : grille de 8 vignettes, phrase en 2 ou 3 touches.

### 2.7 Pseudos et « Rejoindre »

Sûr (lu le 11 décembre 2026) : ni `moteur.js`, ni `lanceur.js`, ni la Rencontre, ni le Duel ne transportent de pseudo ou de ticket ; `/partie` (rejoindre un ami) ne connaît que le tour par tour. Chiffrage : ticket signé à la recherche, pseudo vérifié par la Rencontre, transmis par `trouve`, moteur recopié dans 7 jeux, tests réseau de tous à refaire : lot à part (décision du propriétaire).

## 3. Le jeu

Des apprentis sorciers rangent l'Académie avant l'inspection. Un ou deux **farfadets** se sont déguisés en apprentis : ils transforment les autres en grenouilles et détraquent le château. À chaque grenouille trouvée (ou au son de la cloche), tout le monde se réunit dans la Grande Salle, débat par phrases toutes faites et vote pour renvoyer un suspect.

| Mécanique du genre | Ici |
| --- | --- |
| Équipage, imposteurs | **Apprentis**, **farfadets** (ils se connaissent) |
| Élimination | **Sort de grenouille** à courte portée, avec recharge ; la grenouille reste là, chapeau sur la tête |
| Fantômes | **Esprits follets** : traversent les murs, voient tout, invisibles des vivants ; les apprentis finissent leurs tâches, les farfadets sabotent encore |
| Conduits | **Miroirs magiques** reliés entre eux (farfadets seulement) ; être vu en sortir est une preuve |
| Réunion d'urgence | **Cloche** de la Grande Salle (nombre limité, délai au début, interdite pendant le chaudron) |
| Exclusion | le plus de voix est **renvoyé** (il s'envole sur un balai) ; égalité ou majorité de « passer » : personne |
| Sabotages | **chandelles soufflées** (vision des apprentis réduite), **chaudron qui déborde** (compte à rebours ; deux leviers à tenir en même temps), **hiboux embrouillés** (tâches, plan et outils brouillés), **portes ensorcelées** (une salle fermée quelques secondes) |
| Outils d'information | **plan enchanté** (nombre de personnes par salle), **tableaux-espions** (vues de quelques salles), **registre des chapeaux** (qui est grenouille) |
| Tâches | courtes, longues (plusieurs salles), communes ; mini-jeux de 3 à 15 s ; quelques tâches **visibles** (preuve qu'on est apprenti) |
| Victoire des apprentis | toutes les tâches finies, ou tous les farfadets renvoyés |
| Victoire des farfadets | autant de farfadets que d'apprentis, ou chaudron non réparé |
| Cache-cache | le farfadet est connu, plus rapide par moments ; les apprentis fuient et font baisser le sablier avec leurs tâches ; ni réunion ni vote |

**Rôles spéciaux** (option, originaux) : **Devin** (apprenti : quand un sort est jeté, il sait dans quelle salle), **Gardien** (apprenti : pose un bouclier sur un camarade ; le sort échoue et se recharge), **Métamorphe** (farfadet : prend quelques secondes l'apparence d'un autre).

**Réglages** (partie privée et partie libre) : carte, mode, personnages (4 à 8), farfadets (auto, 1 à 3), niveau des robots, vitesse, vision des apprentis et des farfadets, recharge du sort, tâches communes, longues et courtes, cloches par joueur, durées du débat et du vote, votes anonymes, rôle révélé au renvoi, barre des tâches (toujours, aux réunions, jamais), rôles spéciaux. La partie rapide a des réglages fixes.

**Quatre règles propres au jeu** (ajoutées pendant le développement, réglées par les parties entre robots) :
- **La grenouille coasse** : on l'entend à 7 cases, même à travers un mur (flèche à l'écran, sans la voir). Les grenouilles sont trouvées plus vite ; sans cela, les farfadets gagnaient trop souvent sur les grandes cartes.
- **Magie partagée** : quand un farfadet jette un sort, son complice attend lui aussi le délai entier (`PARTAGE` = 100 %). Deux farfadets ne peuvent pas changer deux apprentis d'un coup.
- **Délai du sort « Auto »** (réglage par défaut, `rechargeAuto`) : il dépend du lieu, du nombre de sorciers et du niveau des robots (table `RECHARGE_AUTO` de `sim/20-regles.js`, 10 à 90 s : court quand un farfadet seul a beaucoup d'apprentis à changer, long à 4 sorciers ou à deux farfadets), pour que chaque camp garde ses chances à toute taille de tablée. Un délai choisi à la main (10 à 90 s) le remplace ; avec un nombre de farfadets choisi à la main, une formule plus simple s'applique (non réglée case par case).
- **Sablier du cache-cache** : le temps laissé au chasseur pour chaque caché dépend lui aussi du lieu et du nombre de sorciers (table `CHERCHE` de `sim/00-base.js`). Les deux tables sont réglées par `outils/regler.mjs` : parties entre robots, recherche par moitiés de la valeur qui met les farfadets à 45 %, puis vérification avec d'autres graines (section 9).

**Solo** : parcours de missions contre les robots (tutoriels, étoiles, sauvegarde), partie libre avec tous les réglages. **Personnalisation** : couleur préférée, chapeaux et familiers débloqués en jouant (aucun achat).

## 4. Architecture

```text
games/qui-a-jete-le-sort/index.html      (assemblé par sources/qui-a-jete-le-sort/assembler.mjs)
├─ jel-i18n-textes, jel-i18n, jel-sauvegarde, jel-tr     modules communs (i18n-jeu.mjs)
├─ jel-sim     sources/…/sim/*.js   : données, cartes, règles, mémoire, robots (contrat jel-sim, état ENTIER)
└─ script du jeu
   ├─ jeu/10-base.js      outils, sauvegarde, réglages, progression (QJS)
   ├─ jeu/15-vue.js       QJS.vue(etat, moi) : tout ce que le joueur a le droit de savoir, et rien d'autre
   ├─ jeu/20-dessin.js    personnages, postes, meubles, effets, icônes, affiche (QJS.dessin)
   ├─ jeu/25-carte.js     dessin du lieu, brouillard de la vue, plan
   ├─ jeu/30-taches.js    16 mini-jeux des tâches (QJS.taches)
   ├─ jeu/40-son.js       34 sons et 6 ambiances (Web Audio, QJS.son)
   ├─ jeu/50-partie.js    partie en cours : commandes, prédiction, HUD, réunion, outils
   ├─ jeu/60-menus.js     écran titre, missions, partie libre, en ligne (salon), bilan, garde-robe
   ├─ jeu/70-lecons.js    25 leçons animées sans texte (QJS.lecons)
   └─ jeu/90-fin.js       démarrage, affiche, images du jeu
```

**Une seule porte entre l'état et l'écran** : l'état de la simulation contient tout (rôles, positions, qui est un robot). Le dessin, l'interface et les sons ne lisent que `QJS.vue(etat, moi)`. « Rien à l'écran ne révèle le rôle d'un autre » se contrôle donc à un seul endroit (`tester-qui-a-jete-le-sort.mjs`, section 3).

- **Simulation entièrement entière** : tick de 100 ms, délai d'entrée d'un tick. Positions en 1/256 de case. Cartes en données (salles et couloirs rectangulaires sur une grille, portes, postes) ; la grille bâtie, les champs de distance (un par poste) et les tables de vision sont dans un **cache hors de l'état**, indexé par la carte seulement.
- **Déplacement par changements de direction** (ordre `ALLER`, 32 directions ou arrêt) : la simulation déplace tout le monde, robots et humains par le même code. L'appareil du joueur **prédit** son propre personnage (même fonction de déplacement) pour un retour immédiat ; les autres sont interpolés entre deux ticks.
- **Les mini-jeux des tâches restent dans l'interface** : la simulation valide le poste, la portée et une durée minimale (`TACHE` début, puis fin).
- **Robots dans le pas** (`bot()` ne renvoie rien) : chaque personnage a un cerveau dans l'état (but, mémoire, soupçons) ; pour un camp tenu par un robot, ses ordres sont appliqués ; pour un humain, seule la mémoire est tenue.
- **Phases** : préparation (6 s : réglages, couleurs, puis tirage des rôles), jeu, réunion (annonce, débat, vote, verdict), fin.
- **Réglages par ordre** : la configuration donnée par la Rencontre ne porte que le mode et les places ; l'hôte envoie ses réglages pendant la préparation (ordre `REGLER`, avec un rang : créateur du salon, héritier, défaut). Une mission solo est dans `config.mission`.
- **Couleurs tirées de la graine** (robots compris) ; chacun peut demander sa couleur préférée et son chapeau pendant la préparation (ordre `STYLE`).
- **Un seul mode en ligne** (`partie` : 8 camps, tous dans la même « équipe » pour le moteur) ; `fin()` renvoie `gagnant: -1`, `camp` (0 apprentis, 1 farfadets), `raison`, un score par camp.

Ordres (entiers) : `ALLER [1, dir]`, `TACHE [2, poste, phase]`, `SORT [3, cible]`, `SIGNALER [4]`, `CLOCHE [5]`, `DIRE [6, famille, a, b]`, `VOTER [7, cible]`, `SABOTER [8, genre, salle]`, `REPARER [9, poste, tenir]`, `MIROIR [10, action, vers]`, `POUVOIR [11, cible]`, `STYLE [12, couleur, chapeau, familier]`, `REGLER [13, rang, …valeurs]`, `PRET [14]`, `OUTIL [15, genre]` (regarder le plan, les tableaux ou le registre), `VERS [16, case]` (marcher jusqu'à une case touchée : téléphone).

## 5. Salon qui reste ouvert, sans toucher au serveur

- **Partie privée** : le créateur tire le code, ses proches le saisissent (pavé de touches). À la fin d'une partie, chaque appareil **retourne seul au salon du même code** : il tente de le rejoindre ; si personne ne l'a rouvert (`salon-inconnu`), il le rouvre ; si un autre vient de le rouvrir (`salon-pris`), il le rejoint.
- **Arrivant pendant une partie** : le serveur répond « personne n'attend avec ce code » (il ne sait pas dire « partie en cours »). Le jeu l'explique et propose **« Attendre mes amis ici »** : l'arrivant ouvre le salon du même code (« Tes amis finissent leur partie. Ils te rejoindront ici. ») et les autres l'y retrouvent à la fin de leur partie ; il prend la place d'un robot à la partie suivante. Limites connues : un code mal tapé donne le même message ; le serveur ferme un salon au bout de 10 minutes d'attente (`SALON_MAX_MS`), la partie de l'arrivant démarre alors avec des robots, et ses amis rouvrent le salon à leur retour.
- **Lancement** : dès que deux joueurs sont réunis, chacun a le bouton « Lancer avec n joueurs » (règle du moteur : pas de chef de salon). Au retour d'une partie, ou pour celui qui attendait ses amis, le départ est automatique 30 s après l'arrivée du deuxième joueur (`DEPART_AUTO_MS`, compte à rebours affiché) : personne ne reste bloqué dans le salon. Seul dans le salon : rien ne part tant que le serveur garde le salon (bouton « Jouer avec des robots maintenant »).
- **Les réglages suivent le salon** : seul le créateur les choisit (bouton « Réglages de la partie ») ; ils partent pendant la préparation avec un rang (ordre `REGLER` : 2 pour le créateur, 1 pour les autres, qui renvoient ceux de la partie précédente du salon ; à rang égal, le camp le plus petit l'emporte). Un arrivant qui ne connaît pas encore le salon n'envoie aucun réglage : il ne passe devant personne.
- **Partie rapide** : « Rejouer » relance une recherche ; les arrivants se retrouvent dans le même groupe. Réglages fixes (ceux par défaut).
- Le salon montre le nombre de vrais joueurs réunis (« Joueurs réunis : n »), jamais qui est un robot : les places libres sont tenues par des robots, révélés au bilan.
- Hors connexion, site de test, serveur absent, budget atteint, personne : la même partie démarre sur l'appareil avec des robots.
- Contrôle : `node scripts/tester-temps-reel.mjs qui-a-jete-le-sort --navigateur`, test 10 (un ami tape le code pendant une partie, attend, un autre le rejoint, départ automatique ; avec `--salon`, en plus : la première partie jouée jusqu'au bilan, « Rejouer », même salon, nouvelle partie).

## 6. Écarts avec le cahier des charges

| Sujet | Cahier | Fait | Raison |
| --- | --- | --- | --- |
| Étapes | validation avant le code, points d'étape | questions d'abord, puis d'une traite | demande du propriétaire du 11 décembre |
| Robots | pictogramme (convention du site) à confirmer | cachés en partie, révélés au bilan | décision du propriétaire |
| Salon | places avec « Toi », vrai joueur ou robot | nombre de joueurs et de robots seulement | robots cachés ; le serveur ne donne que le nombre |
| Arrivant en cours de partie | attend dans le salon | « Attendre ici » après le message du serveur | sans retouche du serveur (décision) |
| Pseudos, « Rejoindre » | si le moteur le permet | non | le moteur ne les transporte pas (décision : plus tard) |
| Durée | 8 à 12 minutes | 6 à 10 minutes | décision du propriétaire |
| Position | « quelques fois par seconde » | changements de direction | moins de requêtes en relais, triche de position impossible |
| Durée | 8 à 12 minutes, puis 6 à 10 (décision) | entre robots : 2 min 15 à 5 min 40 en classique, 1 min 10 à 3 min 40 en cache-cache | les robots font leurs tâches vite et débattent peu ; avec de vrais joueurs (tâches à la main, débat de 45 s, vote de 25 s), à mesurer aux essais réels |
| Équilibre | farfadets vainqueurs dans 35 à 55 % des parties entre robots de même niveau | tenu sur toute la grille du réglage automatique (section 9) ; pas avec un nombre de farfadets choisi à la main | un farfadet seul à 7 ou 8 (18 à 40 %), deux à 6 (79 à 90 %), trois à 8 (91 à 97 %) : choix du créateur de la partie, non réglé ; le jeu refuse seulement les tablées où un seul sort suffirait (deux farfadets à 5, trois à 7) : l'écran des réglages ne propose que 1 farfadet à 4 ou 5 personnages, 2 au plus à 6 ou 7, 3 au plus à 8 (`peindreLibre` de `jeu/60-menus.js`, même règle que `tirage` de `sim/20-regles.js`) |
| Délai du sort | un réglage | « Auto » dépend aussi du niveau des robots | un même délai ne tenait pas les trois niveaux dans la fourchette (les robots faciles votent presque au hasard, les forts presque sans erreur) |
| Descriptions | passées au humanizer (boucle de nuit) | non | jeu ajouté à la main ; à lancer à part si le propriétaire le veut |

## 7. Contrôles

- `node scripts/tester-qui-a-jete-le-sort.mjs` (inscrit au registre `scripts/tests-jeux.json` : « Contrôle des jeux » le lance par `node scripts/tests-jeux.mjs qui-a-jete-le-sort`, puis réassemble et compare ; `--long` : 300 parties par cas et fourchette 35–55 %) : contenu (3 lieux sans défaut, 16 mini-jeux, missions, textes), tirage équitable des rôles, vue du joueur (elle ne change pas quand on échange en secret les rôles et les pilotes des autres ; personne derrière un mur), parties entières entre robots dans chaque lieu et chaque mode, robots faciles battables, joueur parti remplacé par un robot qui garde son rôle.
- `node sources/qui-a-jete-le-sort/outils/equilibre.mjs` : mesures d'équilibre (parties entre robots, `--cas lieu:sorciers,…`, `--niveau`, `--mode 1` pour le cache-cache, `--farfadets`, `--missions` : un robot à la place du joueur) ; `outils/regler.mjs` : réglage des tables `RECHARGE_AUTO` et `CHERCHE` ; `outils/carte.mjs` : plan de chaque lieu en texte.
- `node scripts/tester-temps-reel.mjs qui-a-jete-le-sort` : déterminisme, rejeu, reprise, Worker. Le jeu s'annonce par `essais: { cooperatif: true, rolesCaches: true }` (`docs/cadrage-temps-reel.md`, section 21).
- Contrôles du site : `validate-games --jouer`, `tester-sauvegarde`, `check-i18n`, `regles-seo`, `verifier-seo`, `controle-taxonomie`.

## 8. Plan (d'une traite)

1. Simulation et outils Node (cartes, règles, robots), équilibre.
2. Interface : dessin, partie, réunion, tâches, sons.
3. Menus : missions, partie libre, en ligne et salon, bilan, garde-robe.
4. Textes (5 langues), affiche, images du jeu, fiche, référencement.
5. Contrôles, politique de confidentialité, documentation, pull request ; fusion sur accord écrit du propriétaire.

## 9. État et mesures

État au 18 décembre 2026 : jeu complet, contrôles verts en local, pull request à ouvrir au signal de la coordination ; fusion sur accord écrit du propriétaire. Jamais essayé par des personnes : tout ce qui suit est mesuré par des robots et des navigateurs pilotés.

**Contenu** : 3 lieux (tour, aile, château), 16 mini-jeux de tâches, 4 sabotages, 3 rôles spéciaux, 2 modes, 24 missions (72 étoiles), 25 leçons animées, 34 sons et 6 ambiances, 419 textes par langue ; `games/qui-a-jete-le-sort/index.html` : 701 Ko.

**Tirage des rôles** (2 400 tirages à 8, joueurs et robots mêlés) : chaque place est farfadet dans 23,9 à 25,7 % des parties (25 % attendus) ; à 5 : 18,8 à 20,6 % (20 % attendus).

**Équilibre du mode classique** : part des parties gagnées par les farfadets, entre robots de même niveau, réglage automatique (1 farfadet jusqu'à 6 sorciers, 2 au-delà), 300 parties par case, graines différentes de celles du réglage. Facile / normal / fort :

| Sorciers | Tour | Aile | Château |
| --- | --- | --- | --- |
| 4 | 47 / 45 / 40 | 42 / 40 / 47 | 45 / 48 / 47 |
| 5 | 46 / 48 / 46 | 43 / 40 / 48 | 44 / 45 / 46 |
| 6 | 36 / 46 / 45 | 42 / 46 / 42 | 46 / 41 / 45 |
| 7 | 47 / 44 / 50 | 44 / 44 / 48 | 48 / 46 / 49 |
| 8 | 43 / 43 / 41 | 46 / 51 / 46 | 45 / 47 / 46 |

Les 45 cases sont entre 36 et 51 % (cahier des charges : 35 à 55 %). Une case mesurée sur 300 parties bouge de 3 points environ d'une série à l'autre : les quatre cases les plus basses ont donc été remesurées sur 300 autres parties, soit 600 en tout : tour à 6 au niveau facile 37,5 % (36 puis 39), tour à 4 au niveau fort 42 % (40 puis 44), aile à 4 et aile à 5 au niveau moyen 40 % (40 puis 40). La tour à 6 est la plus juste : le délai du sort y est déjà au plus court (10 ou 11 s) ; ce n'est pas une tablée que le jeu choisit de lui-même (à 6, il prend l'aile). Avant le réglage du 18 décembre, 17 des 41 cases mesurées sortaient de la fourchette (15 à 69 %), surtout au niveau fort (26 à 34 % à un seul farfadet).

**Équilibre du cache-cache** (part des parties gagnées par le chasseur, mêmes conditions) :

| Sorciers | Tour | Aile | Château |
| --- | --- | --- | --- |
| 4 | 43 / 48 / 39 | 46 / 44 / 48 | 39 / 42 / 51 |
| 5 | 45 / 52 / 41 | 49 / 43 / 51 | 51 / 44 / 46 |
| 6 | 45 / 43 / 46 | 41 / 45 / 47 | 51 / 48 / 46 |
| 7 | 47 / 47 / 43 | 45 / 45 / 47 | 50 / 48 / 51 |
| 8 | 44 / 45 / 43 | 49 / 43 / 47 | 46 / 48 / 42 |

Les 45 cases sont entre 39 et 52 %. Les deux plus basses, remesurées sur 300 autres parties : tour à 4 au niveau fort 36 % (37,5 % sur 600), château à 4 au niveau facile 40 % (39,5 % sur 600) ; elles restent dans la fourchette, près du bas. Avant le réglage : de 12 à 71 % (le sablier grandissait trop vite avec le nombre de cachés).

**Durée d'une partie entre robots** : 2 min 15 (tour à 4) à 5 min 40 (château à 8) en classique, 1 min 10 à 3 min 40 en cache-cache.

**Nombre de farfadets choisi à la main** (robots normaux, 200 parties) : un seul farfadet à 7 ou 8 sorciers gagne 18 à 40 % des parties ; deux farfadets à 6 : 79 à 90 % ; trois à 8 : 91 à 97 %. Ces tablées ne sont pas réglées (section 6).

**Parcours** (150 parties par mission, un robot à la place du joueur, du niveau de la mission) : missions 1 à 8 (robots faciles) gagnées dans 81 à 100 % des cas comme apprenti, 41 à 60 % comme farfadet ; missions 9 à 20 (robots normaux) : 46 à 72 % comme apprenti, 59 à 71 % comme farfadet ; missions 21 à 24 (robots forts) : 45 à 73 % ; cache-cache : 46 à 77 %. Aucune mission sous 41 %.

**Contrôles passés le 18 décembre 2026** (sur la branche à jour de main, jeu réassemblé) : `node scripts/tests-jeux.mjs qui-a-jete-le-sort` (test dédié, 24 contrôles, puis réassemblage identique) ; `tester-qui-a-jete-le-sort.mjs --long` (300 parties par cas, 42 à 48 %) ; `tester-temps-reel.mjs` sur les 14 jeux en temps réel (218 contrôles) ; `tester-temps-reel.mjs qui-a-jete-le-sort --navigateur` (26 contrôles : seul et hors ligne, pair-à-pair, relais, coupures, partie privée à 3 par le pavé de touches, départ d'un joueur, **test 10** : code refusé pendant une partie, « Attendre ici », second arrivant, départ automatique au bout de 30 s, première partie intacte), et une fois avec `--salon` (la première partie jouée jusqu'au bilan, « Rejouer », les deux joueurs se retrouvent dans le même salon, nouvelle partie) ; `tester-temps-reel.mjs qui-a-jete-le-sort --wrangler` (28 contrôles : parties de 1 660 à 2 020 ticks contre le Worker local à 0, 150 et 400 ms de latence, avec pertes et coupures, aucun écart) ; écran des réglages essayé dans Edge (choix des farfadets selon le nombre de personnages) ; `validate-games --jouer` (99 % de la largeur occupée sur ordinateur), `tester-sauvegarde`, `check-i18n` (navigateur), `regles-seo`, `verifier-seo`, `controle-taxonomie`. Les essais au navigateur ont tourné avec Edge, sur des copies locales des scripts à d'autres ports (d'autres sessions occupaient les ports habituels).

**Limites connues** :
- Les rôles sont lisibles par qui ouvre les outils de développement d'un ordinateur (décision du propriétaire, section 1).
- Un arrivant pendant une partie voit « personne n'attend avec ce code », puis « Attendre mes amis ici » (section 5) ; le serveur ferme un salon après 10 minutes d'attente.
- Ni pseudo ni bouton « Rejoindre » (décision : plus tard, pour tous les jeux en temps réel).
- Les descriptions de la fiche ne sont pas passées au humanizer.
- La difficulté réelle des missions et la durée des parties avec de vrais joueurs restent à juger en jouant.

**Reste (propriétaire)** : essai sur de vrais téléphones, seul puis à plusieurs (wifi et 4G, partie privée par code, retour au salon après une partie), sons à l'oreille, accord écrit pour la fusion. Le moteur, le lanceur et le code du serveur ne changent pas ; le Worker se redéploie seul à la fusion (`multijoueur.yml`) pour connaître la simulation du jeu.
