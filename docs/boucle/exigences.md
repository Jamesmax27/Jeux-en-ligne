# Plaisir et beauté : ce qu'on exige d'un jeu de la boucle

Grille commune au créateur, au réparateur et au relecteur. Elle s'ajoute à `CONSIGNES-JEU.md`, qui fixe les règles techniques. Un jeu qui respecte toutes les règles techniques et n'amuse personne n'est pas publié.

## 1. Plaisir

1. **Le geste répond tout de suite.** Chaque toucher change quelque chose à l'écran dans la même image : déformation, éclat, son, petite secousse. Un toucher sans effet visible n'existe pas.
2. **On joue en moins de 10 secondes.** Après « Jouer », le joueur agit sans avoir rien lu ; il réussit quelque chose avant 20 secondes. Le tutoriel est un geste montré (doigt animé) dans le vrai niveau 1, jamais une page de texte.
3. **La difficulté est douce, puis franche.** C'est la première plainte des joueurs du site : « trop difficile ». Un joueur de l'âge visé qui découvre le jeu gagne les niveaux 1 à 3 du premier coup, même distrait ; vers le niveau 5, il gagne en 1 à 3 essais ; vers le niveau 10, en 2 à 4 ; le dernier niveau en demande 3 à 6. Dans le doute, plus facile : les étoiles sont là pour les plus forts.
4. **Tous les niveaux sont faisables.** Ce n'est pas une impression : c'est prouvé, niveau par niveau (section 3).
5. **Rater ne punit pas.** On voit pourquoi on a raté, c'est drôle ou spectaculaire, et on rejoue d'un seul toucher en moins de 2 secondes.
6. **Il y a une décision** toutes les quelques secondes : un risque à prendre, un ordre à choisir, un pouvoir à garder pour plus tard. Suivre une consigne n'est pas une décision.
7. **Le jeu change en route.** Une vraie nouveauté tous les 2 ou 3 niveaux (elle modifie la façon de jouer, pas seulement la vitesse ou le nombre), puis mélangée aux précédentes. Les niveaux 3, 10 et 17 ne se ressemblent ni à l'œil ni à la main.
8. **Aucune attente.** Jamais plus de 3 secondes sans rien à faire. Une partie dure de 30 secondes à 3 minutes.
9. **Réussir se fête.** Fin de niveau : effet franc, étoiles qui tombent une à une avec leur son, « Niveau suivant » en un toucher. On voit ce qui grandit ou se débloque.

## 2. Beauté

1. **Grand.** Sur un téléphone de 390 × 844, le héros ou l'objet principal fait au moins 100 pixels de haut (12 % de l'écran) ; ce qu'on touche, au moins 48 pixels. Le défaut le plus fréquent des jeux de la boucle : des personnages minuscules au milieu d'un grand vide. Rapproche la caméra.
2. **Rempli.** Trois plans : un premier plan (feuillage, rebord, poussière), le jeu, un fond travaillé. Aucune grande zone unie ou vide, sur téléphone comme sur ordinateur.
3. **Lumineux.** Une source de lumière visible, des ombres portées, un contour clair sur le sujet. Un jeu 13+ aussi : ambiance forte, jamais une image noire ; le sujet et le danger se voient au premier coup d'œil, écran au soleil.
4. **Une palette tenue.** Une couleur dominante, une seconde, un accent vif réservé à ce qui compte (héros, objectif, danger). Le sujet tranche toujours sur le fond.
5. **Du volume et de la matière.** Dégradés, reflets, ombrages, textures dessinées par le code. Pas de rectangles ni de ronds nus, pas d'emoji en guise de dessin (leur aspect change d'un appareil à l'autre).
6. **Vivant.** Rien n'est figé : respiration, herbe, nuages, lumière qui tremble. Les objets s'écrasent et s'étirent, prennent de l'élan, rebondissent. Particules, traînées et petite secousse de caméra aux moments forts, jamais au point de cacher le jeu.
7. **Des personnages, pas des formes.** De grands yeux, une silhouette reconnaissable, des poses et des réactions : peur, joie, effort.
8. **Une interface assortie.** Même trait, mêmes couleurs que le jeu ; peu d'éléments, gros et lisibles, qui ne couvrent pas l'action.
9. **Un seul style** pour tout : même trait, même lumière, même niveau de détail, de l'écran titre au dernier niveau.
10. **À lui seul.** Le héros, les objets et les couleurs ne pourraient pas sortir d'un autre jeu du site. Les ateliers (`docs/boucle/moteurs.md`) donnent la lumière et les effets, pas l'identité : un jeu fait avec leurs réglages d'usine se reconnaît et plafonne à 6.

Test final : regarde une capture prise au hasard en pleine partie, réduite à 200 pixels de large. Voit-on tout de suite qui on est, où est le danger, et a-t-on envie d'y toucher ?

## 3. Prouver que chaque niveau est faisable

Des joueurs ont signalé des niveaux impossibles. Chaque jeu contient donc son propre joueur automatique, et un niveau que ce joueur ne gagne jamais empêche la publication.

**Contrat `window.JEL_ESSAI`.** Quand cette variable existe (posée avant le code du jeu, comme `JEL_APERCU`), elle vaut un numéro de niveau. À la fin de l'initialisation : `if (window.JEL_ESSAI) { essayer(window.JEL_ESSAI); return; }`. Le jeu ouvre aussitôt ce niveau, sans écran titre, ni tutoriel, ni son, ni sauvegarde, et un joueur automatique le joue jusqu'à la vraie victoire ou la vraie défaite, avec le `FMG.reportEnd` habituel (même numéro de niveau). Juste avant, il range les étoiles obtenues dans `window.JEL_ESSAI_ETOILES`.

Ce joueur ne triche pas :

- il passe par **les mêmes fonctions que le doigt ou le clavier** (celles que les événements appellent) ; il ne change jamais l'état, la vitesse, le chrono ni l'objectif, et le niveau est exactement celui des joueurs ;
- il a des **réflexes humains** : il décide d'après ce qui était visible 250 ms plus tôt, agit 4 fois par seconde au plus, vise à 5 % de la largeur près ;
- dans un **puzzle**, un solveur trouve la solution à partir du départ réel, puis la joue coup par coup, une action par seconde ; les étoiles se calculent d'après son nombre de coups ;
- en **temps réel**, c'est le robot de niveau moyen, mis à la place du joueur dans les niveaux solo ;
- niveau tiré au hasard : une graine fixe par niveau, ou une génération qui part de la solution. Le hasard des adversaires et du joueur automatique vient de `Math.random` : l'outil le change à chaque essai.

Contrôle : `node scripts/essai-jeu.mjs <id> --niveaux` (3 essais par niveau ; `docs/boucle/essai.md`). Ce qu'on attend :

- niveaux 1 à 3 : 3 victoires sur 3, avec de la marge ;
- niveaux du milieu : 2 ou 3 sur 3 ; derniers niveaux : au moins 1 sur 3 ;
- 3 étoiles atteintes au moins une fois sur chaque niveau, sinon une explication chiffrée de la façon de les avoir ;
- 30 secondes à 3 minutes par niveau.

Range le tableau dans le cahier de conception. Un niveau gagné de justesse à chaque fois par un joueur automatique bien réglé est trop dur pour un enfant : donne plus de temps ou de place.

## 4. Noter un jeu

Deux notes de 0 à 10, une pour le plaisir, une pour la beauté, avec cette échelle :

| Note | Plaisir | Beauté |
| --- | --- | --- |
| 3 | on ne comprend pas, ou on subit | formes nues, écran vide ou noir |
| 5 | on joue trois niveaux par politesse | propre mais vide, petit, figé |
| 6 | agréable, vite oublié | correct, sans relief ni vie |
| 7 | on finit quelques niveaux de plus que prévu | joli, cohérent, vivant |
| 8 | on relance sans réfléchir, on le montre | on s'arrête sur l'image |
| 9 | un des meilleurs jeux du site | on ne croit pas que c'est un petit jeu gratuit |

Un jeu se publie à partir de **7 en plaisir et 6,5 en beauté**. Juge ce qui est à l'écran et dans le code, pas l'intention du cahier de conception.
