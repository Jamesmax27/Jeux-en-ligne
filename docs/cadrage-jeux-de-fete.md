# Jeux de fête à 8 joueurs — cadrage

> Toute IA qui touche à `sources/fete-commun/`, à un jeu dont l'assembleur l'utilise (`sources/<id>/assembler.mjs`), à `games/<id>/` de l'un d'eux ou à `scripts/tester-jeux-de-fete.mjs` lit d'abord ce fichier, puis `docs/cadrage-temps-reel.md` (moteur, lanceur, Worker). On ne modifie jamais `games/<id>/index.html` à la main : `node sources/<id>/assembler.mjs`, puis `node scripts/tester-jeux-de-fete.mjs <id>`.

## 1. Demande et décisions du propriétaire (17 décembre 2026)

Demande : trois jeux pour le site, inspirés seulement du **principe** de trois mini-jeux de fête connus (pas de leur décor, de leur dessin ni de leurs noms), jouables en ligne à 4 et surtout à 8 joueurs.

| Principe | Jeu | Univers |
| --- | --- | --- |
| Défendre son but avec un bouclier ; une balle qui entre marque pour le dernier qui l'a touchée ; sa propre balle dans son but ne rapporte rien | **Comètes Rebondissantes** : petits robots d'une station spatiale | `espace` |
| Marcher sur une case la capture ; on ne marche pas sur le territoire adverse ; le plus grand territoire gagne ; en équipe, on marche sur les cases des coéquipiers | **Jardin des Couleurs** : jardiniers qui font fleurir le sol | `nature` |
| Plateforme qui se désagrège puis se reconstruit ; rester dessus ; difficulté croissante ; dernier debout | **Banquise en Miettes** : pingouins sur une banquise qui craque, fond et regèle (un plouf ramène au rivage) | `animaux` |

Choix du propriétaire (questions posées au début, développement d'une traite ensuite) :

- **3D, caméra fixe** en plongée ; **6 ans et plus**.
- En ligne : **chacun pour soi à 8, chacun pour soi à 4, 4 contre 4, 4 équipes de 2** ; partie en **3 manches courtes**, points cumulés, podium.
- Places libres tenues par des robots **cachés jusqu'au bilan** : pendant la partie, chacun n'est qu'une couleur ; le bilan dit qui était un robot. Aucun pseudo (il faudrait toucher au lanceur).
- Nouveautés retenues : Comètes — renvoi puissant, obstacles selon l'arène, comète dorée (3 points), pas de bonus ; Jardin — boucle fermée qui fleurit d'un coup, bonus à ramasser (arrosoir, graines turbo, pelle), pas de bourdons ; Banquise — glissade qui pousse, saut, ni bonus ni événements.
- Une pull request par jeu ; Claude fusionne quand tous les contrôles sont verts (section 12 de `CLAUDE.md`).

## 2. Organisation du code

Les trois jeux partagent une **enveloppe commune** et ne diffèrent que par leur simulation, leur scène 3D, leurs règles d'affichage et leurs leçons.

```text
sources/fete-commun/
├─ assembler.mjs      assembler(id) : rassemble sim, Three.js, enveloppe et jeu dans le gabarit, puis les textes
├─ gabarit.html       page du jeu : blocs jel-i18n, jel-sauvegarde, jel-tr, jel-sim, écrans, CSS commun
├─ three.js           Three.js r187 réduit (même copie que Tempête de cocos), licence MIT
├─ jeu/               enveloppe commune, rangée par nom avec les fichiers jeu/ du jeu
│  ├─ 10-base.js      espace F (window.FETE) : textes, écrans, couleurs, progression (JEL_SAVE), sons
│  ├─ 40-son.js       sons et musique synthétisés (Web Audio), réglés par F.regles.musique
│  ├─ 45-manette.js   manette au doigt (direction) et touches (flèches, ZQSD, WASD, Espace…)
│  ├─ 50-partie.js    partie à l'écran : boucle d'images, ordres, évènements, chrono, scores, entracte
│  ├─ 60-menus.js     écrans : carrière, leçon, partie libre, en ligne (rapide, privée par code), salon, options, pause, bilan
│  └─ 90-fin.js       window.JEL_NIVEAUX, JEL_AFFICHE, JEL_APERCU, démarrage
└─ textes/<langue>.json   textes communs (5 langues)

sources/<id>/
├─ assembler.mjs      deux lignes : assembler('<id>')
├─ sim/NN-*.js        simulation (bloc jel-sim) : données, partie, robots, export window.JEL_SIM
├─ jeu/NN-*.js        20-scene.js (F.scene), 30-regles.js (F.regles), 70-lecons.js (F.lecons)
├─ style.css, hud.html    facultatifs (marques /*F:STYLE*/ et <!--F:HUD-->)
├─ textes/<langue>.json   textes du jeu (l'emportent sur les textes communs de même clé) et fiche (meta)
└─ outils/            sim.mjs (mesures à la main), essais.mjs (règles, lancé par le test)
```

Assemblage : `node sources/<id>/assembler.mjs` écrit `games/<id>/index.html`, puis fusionne les textes communs et ceux du jeu dans un dossier temporaire et lance `scripts/i18n-jeu.mjs --assembler <id> --sources <dossier>` (fiche `game.json`, slugs au premier passage). Il refuse `</script` dans un morceau et toute adresse `http(s)://` hors de Three.js (espaces de noms XML).

## 3. Contrat de la simulation (en plus de `jel-sim`)

- **Premier mode caché à 2 places** (`duel`) : c'est le mode par défaut du moteur, celui que le Worker et `tester-temps-reel.mjs` emploient quand rien n'est choisi (appariement à deux). Les écrans ne proposent que `outils.MODES_MENU` (`chacun8`, `chacun4`, `equipes`, `duos`). Le testeur prend pour le Worker le premier jeu temps réel non coopératif par ordre alphabétique : Banquise en Miettes (`banquise-…`) passera devant `bataille-des-cellules`, d'où ce mode obligatoire.
- **`cartes`** : au moins deux (le serveur groupe les joueurs par carte ; « au hasard » rejoint une carte choisie). Dans le Jardin, la carte est le jardin de la première manche ; les deux autres sont tirés dans l'état.
- **Carrière** : `config.niv` (1 à 20), une manche ; le joueur est toujours le camp 0 ; la force des adversaires vient du niveau. En ligne et en partie libre : 3 manches.
- `fin` : `gagnant` = l'**équipe** gagnante (−1 : égalité), un score par camp.
- État fait d'entiers seulement ; hasard tiré de l'état (`TR.aleaDe`).

## 4. Ce que chaque jeu fournit à l'enveloppe

- `F.scene` : `init`, `taille`, `rendre`, `lenteur` (appareil lent : rendu allégé), `entrer(etat, M)`, `quitter`, `dessiner(pa, M, alpha, maintenant, dt)`, `menu` (décor animé derrière les menus), `affiche` (scène de `JEL_AFFICHE`, sans interface).
- `F.regles` : `musique`, `actions` (boutons d'action à l'écran, vides pour le Jardin), `ordreDirection`, `action`, `scores`, `monScore`, `entracte`, `nouvelleManche`, `evenement`, `aide`, `entrer`, `classement`, `etoiles`, `defis`, `infoNiveau`, `texteNiveau`, `stats`, `record`, `apercu(n)` (partie figée de `JEL_APERCU`), `apercuApres`.
- `F.lecons.jouer(canvas, n)` : animation sans texte de la fiche d'un niveau (`{ arreter }`).

Écran « Jouer en ligne » : choix du mode (`data-act="trMode"`, partagé avec la partie privée), « Partie rapide » (`data-tr="chercher"`), « Créer une partie privée » (`data-tr="creer"` : mode et niveau des robots, code de 4 caractères dont le premier dit le mode), « Rejoindre avec un code » (`data-tr="rejoindre"`, pavé de touches). Salon : sièges, « Lancer avec n joueurs » (`#trLancer`), « Jouer avec des robots maintenant » (`data-tr="robot"`). Bandeau de réseau `#reseau` (classes `hidden` et `cache` ensemble, texte vidé à sa disparition : `tester-temps-reel.mjs` lit la classe `cache`) ; l'état de l'appareil (« Connexion perdue… ») et celui des autres joueurs (camp par camp, « Un joueur a un problème de réseau. ») sont gardés à part, le premier passe avant : le retour d'un autre joueur n'efface jamais ma propre coupure. Un robot qui prend la place d'un joueur parti n'est pas annoncé (robots cachés jusqu'au bilan).

## 5. Jardin des Couleurs (`games/jardin-des-couleurs/`)

- Grille de 12 à 22 cases de côté ; chaque case : obstacle, terre nue ou fleurs d'un jardinier. Marcher fait fleurir la case sous ses pieds ; les fleurs d'une **autre équipe** arrêtent ; celles des coéquipiers se traversent sans changer.
- **Boucle fermée** : toute zone qui ne touche plus le bord et que les fleurs de l'équipe entourent fleurit d'un coup, sauf si un adversaire s'y tient.
- Bonus (toutes les 5 s environ, 11 s au sol) : **arrosoir** (carré de 5 × 5 cases de terre nue), **graines turbo** (une fois et demie plus vite pendant 4 s), **pelle** (5 s pour traverser et prendre les fleurs des autres).
- Manche en ligne : 60 s ; points de la manche = nombre d'équipes devancées ; 3 manches, trois jardins différents parmi 8 (prairie, mare, rocaille, haies, ruisseaux en croix, kiosque, jardin à la française, îlots), chacun symétrique par quart de tour.
- Carrière : 20 niveaux (2 à 8 jardiniers, équipes aux niveaux 6, 11, 15 et 17), étoiles : victoire, puis part du jardin ≥ 1,25 et ≥ 1,5 fois la part juste. Valeurs en tête de `sim/00-donnees.js` (`NIVEAUX`, `FORCES`).
- Mesures (17 décembre 2026, `node sources/jardin-des-couleurs/outils/sim.mjs niveaux | duels | modes`) : partie en ligne de 205 s ; robot difficile contre facile 91 %, moyen contre facile 78 %, difficile contre moyen 81 % ; un robot moyen (force 3) tenant la place du joueur gagne de 20 à 85 % des parties selon le niveau (13 et 19, à 8 jardiniers, adoucis : 35 % et 25 % ; le robot très fort : 55 % et 50 %) ; fichier de 834 Ko.

## 6. Comètes Rebondissantes (`games/cometes-rebondissantes/`)

- Station en polygone régulier : 4 côtés jusqu'à 4 robots (le 1 contre 1 se joue face à face, les deux autres côtés sont des murs), 8 côtés au-delà. Chaque robot garde la porte au milieu de son côté avec un bouclier qui glisse le long de la porte (ordre `[1, jx]`, −100 à 100). Géométrie (`GEOM`), vitesses et durées en tête de `sim/00-donnees.js`.
- Une comète qui entre dans une porte rapporte un point au **dernier robot qui l'a touchée**, s'il n'est pas de l'équipe de la porte ; sa propre comète, celle d'un coéquipier ou une comète que personne n'a touchée ne rapporte rien. Chaque renvoi accélère la comète de 6 % (180 % au plus) ; une comète que personne n'a touchée depuis 5,5 s est relancée vers une porte.
- **Renvoi puissant** (ordre `[2]`, bouton éclair, Espace, Entrée ou Maj) : le bouclier reste chargé 0,4 s, la comète touchée repart 1,65 fois plus vite ; recharge de 2,5 s. **Comète dorée** : 3 points, la première au bout de 10 s puis une toutes les 16 s, une seule à la fois. Ni bonus ni évènement (choix du propriétaire).
- **8 arènes** (cartes du moteur), obstacles posés de la même façon devant chaque porte : ouverte, planète au centre, astéroïdes, piliers, portails (la comète ressort par le portail d'en face), satellites (petites lunes en orbite), couronne, tempête.
- Manche en ligne : 60 s ; points de la manche = nombre d'équipes devancées aux buts ; 3 manches, trois arènes différentes (la première est la carte).
- Carrière : 20 niveaux (2 à 8 robots, équipes aux niveaux 6, 11, 13, 15, 17 et 19 ; renvoi puissant dès le niveau 4, comète dorée dès le niveau 7), étoiles : victoire, points marqués ≥ `a` (la comète dorée en vaut 3), comètes encaissées ≤ `b` (`NIVEAUX`, `FORCES`).
- Caméra : derrière la porte du joueur, à l'extérieur de la station ; la droite de l'écran est toujours la droite du bouclier. Bouclier épais à liseré blanc avec une lueur au sol, robot reculé derrière lui et étiquette « Toi » sur la porte, pour qu'on le lise d'en haut ; en paysage, le panneau des conseils passe dans la marge de gauche (`style.css` du jeu).
- Mesures (17 décembre 2026, `node sources/cometes-rebondissantes/outils/sim.mjs duels | modes`) : partie en ligne de 205 s ; robot difficile contre facile 98 %, moyen contre facile 93 %, difficile contre moyen 84 % ; équité 52 sur 100 ; 16 µs par tick ; le robot le plus fort à la place du joueur gagne chaque niveau au moins une fois ; fichier de 850 Ko.

## 7. Contrôles

- `node scripts/tester-jeux-de-fete.mjs [id…]` (chaque jeu est inscrit au registre `scripts/tests-jeux.json`, avec `"fichiers": ["sources/fete-commun/"]` ; `node scripts/tests-jeux.mjs <id>` lance ce test puis réassemble et compare à `games/<id>/`, comme « Contrôle des jeux ») : contrat, modes joués entre robots jusqu'au bout, rejeu et reprise identiques, entiers, carrière, puis `sources/<id>/outils/essais.mjs` (Jardin : frontière, coéquipiers, boucle, boucle occupée, boucle d'équipe, arrosoir, pelle, turbo, points de manche, chaque niveau gagnable ; Comètes : renvoi, renvoi de biais, but et comète dorée, sa propre comète, murs du 1 contre 1, renvoi puissant et recharge, bouclier dans sa porte, portails, stations identiques devant chaque porte, jamais de comète hors de la station, points de manche, équité, chaque niveau gagnable).
- `node scripts/tester-temps-reel.mjs <id>` (puis `--wrangler`, puis `--navigateur`, l'un après l'autre : ports partagés), `validate-games.mjs <id> --jouer`, `tester-sauvegarde.mjs`, `check-i18n.js`, `regles-seo.mjs`, `verifier-seo.mjs`, `controle-taxonomie.mjs` ; images du jeu `apercus-jeu.mjs` et jaquette `jaquette-sans-texte.mjs <id> --affiche --sortie cover.webp`.

## 8. Limites connues

- Fluidité non mesurée sur de vrais téléphones à 8 jardiniers ou 8 robots (rendu allégé automatique sur appareil lent).
- Pas de pseudo pendant la partie (robots cachés, aucune modification du lanceur).
- Une partie en ligne s'arrête sur le serveur au bout de 20 minutes (moteur commun) : une partie de 3 manches dure environ 3 min 30.
