# Jouer vraiment à un jeu : `scripts/essai-jeu.mjs`

Pour le créateur, le testeur et le relecteur. Le robot (`validate-games.mjs --jouer`) touche l'écran au hasard : il trouve les pannes, pas l'ennui. Avec cet outil, tu joues : tu écris quelques gestes, tu regardes ce qui s'est passé, tu ajoutes les gestes suivants.

Le temps du jeu est arrêté entre deux essais, et la même liste de gestes redonne exactement la même partie. Tu peux donc prendre le temps de réfléchir, revenir en arrière et changer un seul geste.

## 1. Jouer

```
node scripts/essai-jeu.mjs <id> --niveau 1 --gestes captures/<id>/essais/gestes.json --duree 12 --de 6 --a 12
```

- `--niveau n` : ouvre le jeu au niveau n (sauvegarde posée, « Jouer », puis « Continuer »). `--titre` : reste sur l'écran titre.
- `--gestes` : le fichier que tu écris (dans `captures/`, jamais ailleurs). Sans lui, personne ne joue : utile pour regarder.
- `--duree` : secondes de jeu. `--de`, `--a` : la fenêtre des 8 images (par défaut les 4 dernières secondes). Une fenêtre d'une seconde montre la réponse à un toucher ; une de 30 secondes, le déroulement d'un niveau.
- `--ecran ordinateur` : souris et clavier, 1280 × 670.

Résultat dans `captures/<id>/essais/`, à regarder avec Read : `planche.png` (8 images avec leur heure) et `fin.png` (la dernière image, avec une grille de 0 à 1 pour viser). Le texte affiché donne les boutons visibles et leur position, les fins de partie (gagné ou perdu, et quand), les erreurs, et les sons joués pendant l'essai (tu ne les entends pas : vérifie qu'il y en a un à chaque geste, réussite et choc).

Gestes : une liste JSON, `t` en secondes depuis le début de la partie, positions de 0 à 1 (gauche → droite, haut → bas) :

```json
[
  { "t": 0.5, "clic": "C'est parti" },
  { "t": 1.2, "toucher": [0.5, 0.6] },
  { "t": 2, "toucher": [0.5, 0.6], "duree": 0.8 },
  { "t": 3, "glisser": [[0.5, 0.7], [0.2, 0.7], [0.2, 0.5]], "duree": 1.5 },
  { "t": 5, "tapoter": [0.5, 0.6], "tous": 0.4, "fois": 8 },
  { "t": 9, "touche": "ArrowLeft", "duree": 0.5 }
]
```

Un `glisser` reste posé si `"tenir"` donne des secondes en plus (manette, visée).

Méthode : joue 3 à 6 secondes, regarde, ajoute les gestes suivants, allonge `--duree`, recommence. Joue avec les moyens d'un joueur : 0,25 seconde au mieux pour réagir à ce qui apparaît, un doigt qui vise à peu près. Une partie réussie grâce à des gestes au centième ne prouve rien.

Chaque appel prend de 10 à 60 secondes, un peu plus pour un jeu en 3D ; donne-lui 5 minutes de délai. Un jeu en 3D n'est dessiné que pour les images gardées, en pleine qualité : c'est ce que voit un joueur.

## 2. Prouver les niveaux

```
node scripts/essai-jeu.mjs <id> --niveaux          tous les niveaux
node scripts/essai-jeu.mjs <id> --niveaux 1-3,12   quelques-uns
```

Le jeu se joue lui-même grâce à son joueur automatique (contrat `window.JEL_ESSAI`, `docs/boucle/exigences.md`, section 3) : 3 essais par niveau, avec un hasard différent. Le tableau donne les victoires, la durée moyenne et les étoiles. Un niveau jamais gagné est une erreur ; la publication est alors refusée. Donne à cette commande 10 minutes de délai.
