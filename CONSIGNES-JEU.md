# Consignes pour créer un jeu

Règles obligatoires pour toute IA (ou personne) qui ajoute un jeu au site Free Micro Games.
Elles reprennent et complètent la section 5 de `CLAUDE.md` : un agent qui crée un jeu n'a pas besoin de lire ce dernier. Les robots (`scripts/validate-games.mjs`, `scripts/check-i18n.js`, `scripts/verifier-seo.mjs`…) en vérifient une partie automatiquement ; la relecture de la section 7 vérifie le reste avant toute publication.

## 1. Le public

- Enfants et familles, à partir de 4 ans selon le jeu. Jeux **éducatifs ou d'adresse**, toujours bienveillants. Les jeux pour adolescents (« 13+ ») suivent leurs propres règles, ci-dessous.
- Tout le texte est écrit d'abord en **français**, simple et sans faute (phrases courtes pour les jeunes lecteurs), puis traduit en anglais, espagnol, portugais (Brésil) et allemand (section 3, « Langues »).
- Interdit dans les jeux de moins de 13 ans : violence réaliste, peur, moquerie, compétition humiliante.
- Interdit dans tous les jeux : publicité, achat, lien externe, chat, collecte de données.
- Interdit : personnages, noms, logos ou univers existants (Pokémon, Mario, Disney…). Créations originales uniquement.

### Jeux pour adolescents (« 13+ »)

Un jeu dont `ages` vaut `"13+"` (tuile « 13 ans et + », décision du propriétaire d'octobre 2026) s'adresse aux adolescents et aux adultes. **Tout y est permis**, et ni la relecture, ni la modération, ni l'agent d'idéation ne le refusent pour son ton ou ses thèmes : horreur, peur intense, sursauts, ambiance sombre, monstres effrayants, violence et sang (même réalistes), mort, thèmes durs, humour noir, difficulté élevée. Seules restent les limites qui ne dépendent pas de l'âge :

- les interdits de tous les jeux, ci-dessus (publicité, achat, lien, chat, collecte de données, personnages et univers existants) ;
- ni contenu sexuel ni nudité (13+ n'est pas « adultes ») ;
- ni haine ou discrimination visant des personnes réelles ou des groupes, ni incitation à se faire du mal ou à des actes dangereux dans la vraie vie ;
- la **jaquette**, visible par tous dans le catalogue, intrigue sans choquer : ni sang, ni gore, ni visage terrifiant en gros plan. Le jeu lui-même n'a pas cette limite.

Le jeu affiche « Conseillé dès 13 ans » sur son écran titre (texte traduit, jamais dans une image) : « Au hasard » peut le proposer à tout le monde. Ton adolescent (le tutoiement reste). Sur l'accueil, il est dans le catalogue, la recherche, sa tuile d'âge, « Au hasard » et les Nouveautés de la première ligne, mais jamais dans les Tendances, les nouveautés intercalées de « Mieux notés », les « Derniers jeux ajoutés », ni dans les jeux similaires d'un jeu conseillé avant 10 ans (`pourAdos`, `public/taxonomie.js`). Univers : l'horreur va dans `fantasy` (« Magie et monstres »), sinon dans l'univers de son décor.

## 2. Le contenu et la qualité attendus

### Minimum obligatoire (chaque nouveau jeu)

Un nouveau jeu est **complet et travaillé, jamais un simple prototype** : il doit occuper un enfant **au moins 15 minutes**. La qualité et la richesse du jeu passent avant tout : ne jamais réduire le contenu, les textes, les niveaux ou le gameplay pour aller plus vite. Il contient obligatoirement :

1. **Un écran titre** : le titre en grand, des consignes claires en une ou deux phrases et un gros bouton « Jouer ». Il sert aussi de jaquette (section 5).
2. **Au moins 20 niveaux** (les jeux publiés avant 2026-10-23 en ont 10), de difficulté progressive : les premiers se réussissent du premier coup, les derniers demandent de l'entraînement. Le jeu donne son nombre réel de niveaux, tiré de ses données : `window.JEL_NIVEAUX = NIVEAUX.length;` (même nombre que `"niveaux"` dans `game.json` : le robot les compare).
3. **De vraies nouveautés au fil des niveaux** : une nouveauté (mécanique, obstacle, ennemi, objectif, règle, type de carte…) apparaît au moins tous les 2 ou 3 niveaux, puis se mélange aux précédentes. Pas de niveaux copiés les uns sur les autres.
4. **Un tutoriel animé au début** : une courte démonstration montre le geste à faire (main ou flèche animée), en 3 étapes au plus, et se passe d'un toucher. Chaque nouvelle mécanique est présentée de la même façon à sa première apparition.
5. **Pause et Rejouer** : un bouton pause toujours visible pendant la partie (et la touche Échap ou P) fige tout (temps, mouvements, sons) et propose « Reprendre », « Recommencer » et « Accueil ». Le jeu se met aussi en pause tout seul quand l'écran est caché (`visibilitychange`). Même un jeu sans chrono a ce menu.
6. **Des contrôles tactiles et clavier** : tout se joue au doigt (cibles d'au moins 44 px) et aussi au clavier (flèches, Espace, Entrée) ou à la souris.
7. **Un score ou des étoiles par niveau** : 1 à 3 étoiles selon la réussite (ou médailles, objets à collectionner…).
8. **Une progression sauvegardée avec le module commun `save.js`** (section 3, « Sauvegarde ») : reprise au dernier niveau, fenêtre « Continuer » / « Nouvelle partie » au lancement, bouton « Effacer la sauvegarde ». Les autres souvenirs du jeu (niveaux débloqués, étoiles, meilleur score) peuvent aussi aller dans `localStorage`, toujours dans `try { … } catch (e) { … }` : sans stockage, le jeu marche quand même.
9. **Une sélection des niveaux** : l'écran des niveaux montre ceux qui sont débloqués (avec leurs étoiles) et ceux qui restent fermés ; on peut rejouer n'importe quel niveau débloqué.
10. **Des sons générés avec Web Audio** (aucun fichier audio ; l'atelier commun `son` de `docs/boucle/moteurs.md` en fournit, musiques comprises) pour les actions, réussites, erreurs et fins de niveau, avec un **bouton pour couper le son**, bien visible, dont le choix est mémorisé. Aucun son avant la première action du joueur.
11. **Des animations et des retours visuels soignés** : confettis, étoiles qui s'envolent, compteur qui défile, légère secousse… à chaque action, à chaque réussite et à chaque fin de niveau.
12. **Un écran de victoire et un écran de défaite** : à chaque fin de niveau et en fin de partie, bilan avec score, étoiles gagnées, record battu ou non, et boutons « Niveau suivant » (victoire) ou « Réessayer » (défaite), « Rejouer » et « Niveaux ». Chacun signale la fin au site avec `window.FMG.reportEnd` (section 3, « Fin de partie »).
13. **Une page du jeu bien renseignée (référencement)** : en plus du titre et de la description courte de la carte du catalogue, `game.json` donne dans les 5 langues les textes de la page du jeu : titre et description pour les moteurs de recherche, « À propos du jeu », « Comment jouer », compétences travaillées, texte de la jaquette (section 4). Ils sont écrits une fois le jeu terminé, d'après lui seul, et respectent les règles de `scripts/regles-seo.mjs`.

### Le ressenti

- **Compris en 10 secondes**, grâce à l'écran d'accueil et au tutoriel.
- **Amusant tout de suite**, puis de plus en plus riche.
- Un retour visuel et sonore à chaque action.
- Un niveau dure 1 à 2 minutes ; l'enfant peut s'arrêter et reprendre plus tard grâce à la sauvegarde.

## 3. Les règles techniques

- Un seul fichier `index.html` (HTML + CSS + JavaScript), **moins de 2 Mo**, avec `<html lang="fr">` et `<meta name="viewport" content="width=device-width, initial-scale=1">`.
- **Aucune adresse Internet** dans le fichier : pas de CDN, pas de police Google, pas d'image en ligne. Images en SVG, dessinées en canvas ou en 3D (ateliers communs 3D et 2D : `docs/boucle/moteurs.md`, posés par `node scripts/moteurs-jeu.mjs <id>`) ; polices système (`system-ui, sans-serif`).
- Jouable **au doigt et au clavier/souris**. Cibles tactiles d'au moins 44 px.
- Pensé d'abord pour un **téléphone en portrait** (360 à 430 px de large), et **beau aussi sur ordinateur** (ci-dessous, « Ordinateur »). Pas de défilement de la page pendant le jeu.
- Le jeu tourne dans un **cadre isolé** : `localStorage` peut être refusé. Tout accès au stockage est entouré de `try { … } catch (e) { … }`, et le jeu fonctionne sans sauvegarde.
- Interdits : `alert()`, `confirm()`, `prompt()`, `window.open()`, formulaires, fenêtres pop-up.
- Aucune erreur dans la console, au démarrage comme pendant la partie.
- **Suivi des parties : seulement `FMG.reportEnd` dans le jeu** (ci-dessous). Le lanceur place lui-même, en tête de chaque jeu (anciens comme nouveaux), le script commun de suivi (`SCRIPT_SUIVI` dans `public/suivi.js`), qui lui signale les erreurs JavaScript et fournit `window.FMG.reportEnd` ; il mesure aussi le temps de jeu et envoie le tout au site (« Tendances » de l'accueil, onglet « Stats » de la page privée). Le jeu ne contient donc **aucun code réseau** (`fetch`, `sendBeacon`… : bloqués par la règle de sécurité) et ne doit pas empêcher les erreurs d'arriver jusqu'à `window` (pas de `stopImmediatePropagation()` sur l'événement `error`) ; `window.onerror` reste utilisable.
- Code lisible et commenté en français.
- **Blocs communs** (`<script id="jel-…">` : langue, sauvegarde, temps réel, et les ateliers `jel-three`, `jel-3d`, `jel-2d`, `jel-son`) : ni lus, ni modifiés à la main. `grep -n '<script' games/<id>/index.html` montre où ils sont ; le code du jeu vient après le dernier. Dans un jeu qui contient `jel-three`, ne jamais lire la page d'une traite (une seule ligne y fait 600 Ko).
- **Dérogations** : une exception à ces règles (poids, nombre de niveaux, orientation) n'existe que sur décision écrite du propriétaire pour un jeu précis ; elle est inscrite dans `scripts/derogations-jeux.mjs`, que lisent les robots. Exemple : Marmoria (`docs/cadrage-marmoria.md`, section 19.6).

### Ordinateur (obligatoire)

Beaucoup de joueurs ouvrent le site sur un ordinateur (écran large, 1366 × 768 le plus souvent). Un jeu dessiné dans une colonne de téléphone au milieu de l'écran, avec deux grandes bandes vides ou unies de chaque côté, a l'air cassé (« Le Petit Sorcier et les Nuages », novembre 2026).

- **Le décor remplit toute la largeur** : ciel, sol, paysage, murs, fond animé… se prolongent jusqu'aux bords de l'écran, quelle que soit sa largeur. Jamais de `max-width` sur le conteneur principal ni de fond uni (ou simple dégradé du haut vers le bas) autour d'une colonne.
- **La zone de jeu s'adapte** : elle s'élargit en paysage (plateau ou terrain plus large, caméra qui montre plus de monde) ; si la règle du jeu a besoin d'une largeur limitée (tir vertical, colonne de blocs), la zone de jeu garde sa largeur au centre, mais le décor continue de chaque côté (et peut porter le score, les commandes ou des éléments du monde). Les tailles se calculent d'après la largeur **et** la hauteur (`Math.min(W / …, H / …)`), pour que rien ne soit minuscule ni énorme.
- Les fenêtres (règles, pause, fin de niveau) restent centrées et de taille raisonnable ; c'est le fond derrière elles qui remplit l'écran.
- **Contrôle** : `validate-games.mjs` lance une partie sur un écran de 1366 × 768 et mesure la largeur que le jeu occupe vraiment (capture `captures/<id>/8-ordinateur-partie.png` avec `--jouer`) : moins de 70 % est bloquant pour les jeux ajoutés depuis le 20 novembre 2026, et signalé pour les autres. La relecture regarde cette capture (section 7, point 11).

### Fin de partie (obligatoire)

Le site compte, pour chaque jeu, les parties gagnées et le niveau atteint, afin de savoir quels jeux plaisent et lesquels sont trop durs. Le jeu le signale en **une ligne** à chaque écran de fin :

```js
if (window.FMG) window.FMG.reportEnd({ completed: true, level: niveau });   // écran de victoire
if (window.FMG) window.FMG.reportEnd({ completed: false, level: niveau });  // écran de défaite
```

- **Où** : dans la fonction qui fait passer le jeu à l'écran de victoire (niveau réussi, partie gagnée) ou de défaite (niveau raté, plus de vies, temps écoulé), **une fois** par fin, jamais dans une fonction de dessin appelée à chaque image. Un écran qui sert aux deux issues peut passer un booléen du jeu : `completed: gagne`.
- **`completed`** : `true` pour une réussite, `false` pour un échec. **`level`** : le numéro du niveau joué, à partir de 1 tel que le joueur le voit (`index + 1` si le code compte à partir de 0) ; jeu sans niveaux : le score ; rien de pertinent : `null`.
- **Jeu sans fin** (bac à sable, coloriage, partie infinie sans game over) : `completed: false, level: <score>` chaque fois que le score augmente (le lanceur garde la plus haute valeur), ou `completed: true, level: null` quand le joueur termine une création ou un objectif.
- Le récapitulatif final qui suit la victoire du dernier niveau ne fait pas de 2e appel. Appels répétés sans risque : le lanceur garde « terminé » dès une victoire et le plus haut niveau.
- **La garde `if (window.FMG)` est obligatoire, sur la même ligne** : ouvert seul (hors du lanceur), le jeu n'a pas `FMG`. Rien d'autre à écrire : pas de script à recopier, le lanceur fournit `FMG` à tous les jeux.
- **Contrôles** : `validate-games.mjs` vérifie qu'il y a au moins un appel, avec sa garde, et que le lanceur fournit `window.FMG` dans le jeu ; la relecture (section 7) vérifie qu'il est au bon endroit (victoire et défaite).

### Jeu terminé et étoiles (obligatoire)

Le site donne à chaque joueur un profil (expérience, niveaux, badges, étoiles ; `docs/cadrage-fidelisation.md`). Quand **tout le jeu** est terminé, le jeu l'annonce en **une ligne** — c'est le seul autre message du jeu au site :

```js
if (window.FMG) window.FMG.reportComplete({ stars: etoilesTotal(), maxStars: NIVEAUX.length * 3 });
```

- **Quand** : à l'écran de victoire d'un niveau, **si tous les niveaux ont été gagnés au moins une fois** (le dernier niveau vient d'être gagné, ou il l'a déjà été : le jeu le garde dans sa sauvegarde `JEL_SAVE`). La première fois, c'est la fin du jeu ; ensuite, chaque nouvelle victoire d'un jeu déjà terminé renvoie le total à jour (le site garde le meilleur résultat, sans cumul, et ne redonne jamais le bonus de fin). Jamais avant que tout soit gagné, jamais dans une fonction de dessin.
- **`stars`** : étoiles obtenues dans tout le jeu = somme du **meilleur** résultat de chaque niveau (gardé dans la sauvegarde `JEL_SAVE`, pas seulement en mémoire : le joueur peut avoir repris au niveau 15 avec « Continuer »). **`maxStars`** : étoiles possibles dans tout le jeu (ex. 20 niveaux × 3 = 60). Nombres entiers, `stars` ≤ `maxStars`.
- **`game.json`** : `"etoiles": <maxStars>` (même nombre), posé par `node scripts/etoiles-jeu.mjs <id> <maxStars>` ; le serveur refuse un message qui annonce un autre nombre.
- **Jeu sans étoiles** : `if (window.FMG) window.FMG.reportComplete({});` et pas de champ `"etoiles"` (`node scripts/etoiles-jeu.mjs <id> --sans-etoiles`). **Jeu qui ne se termine jamais** (bac à sable, partie infinie) : aucun appel et `"sans_fin": true` (`--sans-fin`).
- La garde `if (window.FMG)` est obligatoire, sur la même ligne (comme `reportEnd`). Le lanceur fournit `FMG.reportComplete` à tous les jeux (`SCRIPT_SUIVI`) ; il transmet le message au profil (`public/profil.js`), qui l'envoie à la base. Le temps de jeu, lui, est mesuré par le site : rien d'autre à écrire.
- **Contrôles** : `validate-games.mjs` vérifie l'appel, sa garde, et l'accord avec `"etoiles"` / `"sans_fin"` de `game.json` ; la relecture (section 7, point 10) vérifie le bon endroit et le calcul des étoiles.

### Sauvegarde (obligatoire)

Tout jeu garde la progression du joueur sur l'appareil, sans compte ni serveur, avec le module commun **`public/save.js`** (`window.JEL_SAVE`). Dans le cadre isolé du site, le jeu n'a pas de stockage : le module passe par le lanceur, qui garde les données dans le `localStorage` du site sous la clé `save_<id>` ; ouvert seul, le jeu utilise directement `localStorage`.

- **Le module** est recopié dans `index.html` (`<script id="jel-sauvegarde">`, juste après le module de traduction `jel-i18n`, avant le code du jeu) par `node scripts/i18n-jeu.mjs --assembler <id>` (ou `node scripts/i18n-jeu.mjs <id>`). Ne jamais l'écrire ni le modifier à la main.
- **Données** : `{ niveau, score, options }` (+ champs propres au jeu si la reprise en a besoin). `niveau` = numéro, à partir de 1, du niveau où reprendre. Sauvegarde absente, illisible ou d'un autre format : valeurs par défaut.
- **Dans le code du jeu** (`const JEU = '<id>';`) :
  1. **Lancement** : le bouton « Jouer » de l'écran titre (et la touche qui fait la même chose) appelle `JEL_SAVE.reprise({ jeu: JEU, onContinuer: (d) => …, onNouvelle: () => … })`. S'il y a une sauvegarde, une fenêtre propose **« Continuer »** (directement au niveau `d.niveau`), **« Nouvelle partie »** (le parcours normal) et **« Effacer la sauvegarde »** (deux touchers) ; ses textes sont déjà traduits dans les 5 langues par le module. Sans sauvegarde, `onNouvelle()` est appelé tout de suite.
  2. **Fin de niveau** : à chaque niveau N réussi, `JEL_SAVE.save(JEU, { niveau: N + 1, score })`.
  3. **Fermeture de la page** : `JEL_SAVE.surFermeture(() => { if (<partie en cours>) JEL_SAVE.save(JEU, { niveau: <niveau en cours>, score }); })` (`visibilitychange`, `pagehide`, `beforeunload`). Jamais d'écriture depuis l'écran titre : elle écraserait une sauvegarde plus avancée.
  4. Jeu sans niveaux (partie sans fin) : `reprise({ …, sansNiveau: true })`, score et état de la partie sauvegardés par paliers et à la fermeture, sauvegarde effacée (`JEL_SAVE.clear(JEU)`) quand la partie est perdue.
  5. Facultatif : `JEL_SAVE.boutonEffacer({ jeu: JEU, conteneur })` place un bouton « Effacer la sauvegarde » sur l'écran titre (caché sans sauvegarde).
- **Contrôles** : `validate-games.mjs` vérifie que le module est présent, à jour et appelé (`reprise`, `save`, `surFermeture`) ; `node scripts/tester-sauvegarde.mjs <id> --captures` vérifie dans le lanceur que la sauvegarde est écrite à la fermeture, relue après rechargement (« Continuer » ramène au niveau sauvegardé) et effacée par le bouton.
- **Grosses données (facultatif)** : `save.js` est limité à 100 000 caractères. Un jeu qui garde beaucoup plus (grand monde, plusieurs parties, fichier à exporter) ajoute aussi le module **`public/stockage.js`** (`window.JEL_STOCK` : `get`, `set`, `del`, `liste`, `persister`, `place`, `exporter`, promesses ; clés de lettres, chiffres, `-`, `_`, `.`) : un bloc vide `<script id="jel-stockage"></script>` posé juste après `jel-sauvegarde`, rempli par `node scripts/i18n-jeu.mjs <id>`. Dans le lanceur, les données vont dans l'IndexedDB du site (base `fmg-jeux`, clé `<id>/<clé>`, 20 Mo par valeur au plus), et un fichier exporté n'est proposé qu'après un geste du joueur. `JEL_SAVE` reste obligatoire (étape atteinte, fenêtre « Continuer »). Contrôles : `validate-games.mjs` (module à jour, bien placé) et `node scripts/tester-stockage.mjs <id>`. Exemple : Terres Cubiques (5 emplacements).

### Langues (obligatoire)

Le site et chaque jeu existent en **5 langues** : français (langue source), anglais, espagnol (neutre), portugais (Brésil), allemand. Détails et exemples : `I18N.md`.

- **Aucun texte en dur** : tout texte visible (HTML, JavaScript, canvas, messages de fin, `aria-label`, `title`) passe par `t('cle', { variables })` ou par un attribut `data-i18n="cle"` (`data-i18n-html`, `data-i18n-placeholder`, `data-i18n-title`, `data-i18n-aria`).
- Dans le `<head>`, juste après `<title>` et avant tout autre script :
  ```html
  <script type="application/json" id="jel-i18n-textes" data-coin="haut-gauche">{ "fr": {…}, "en": {…}, "es": {…}, "pt": {…}, "de": {…} }</script>
  <script id="jel-i18n"></script>
  ```
  puis `node scripts/i18n-jeu.mjs <id>` remplit le second bloc avec le module commun (`public/i18n/i18n.js`).
- Les 5 langues ont **exactement les mêmes clés**, aucune valeur vide, les mêmes `{variables}`. Pluriel : `{ "one": "{n} étoile", "other": "{n} étoiles" }` (variable `n`). Nombres : `JEL_I18N.nombre(x)`.
- Les attributs `data-i18n` sont appliqués au chargement de la page : un élément que le script remplit lui-même au démarrage reste vide dans le HTML, sans `data-i18n`.
- Si le code utilise déjà `t` comme variable (temps, tour…), prendre l'alias `const traduire = window.JEL_I18N.t;`.
- **Bouton de langue** : ajouté tout seul dans le coin `data-coin` (`haut-gauche`, `haut-droite`, `bas-gauche`, `bas-droite`) ; ou `data-place="id1 id2"` pour le mettre dans des éléments du jeu (accueil, pause) ; ou `data-coin="aucun"` et `JEL_I18N.creerSelecteur({ conteneur })` pour le placer soi-même. Il ne cache aucune commande.
- **Ton** : simple, pour enfants, tutoiement (du, tú, você) ; textes courts. L'allemand est environ 30 % plus long : boutons qui peuvent passer à la ligne, pas de largeur fixe. Noms inventés : les adapter s'ils doivent se comprendre ou faire sourire ; noms de marque : jamais traduits.
- **Touches** : lire `event.code` (position de la touche) ; écrire ZQSD en français, WASD dans les autres langues.
- Jeu qui repose sur des mots ou des lettres du français : `"non_traduisible": true` dans `game.json` (l'interface reste traduite, le catalogue indique « en français »).

### Jeux multijoueurs

Un jeu multijoueur (à plusieurs en ligne, robots aux places vides) suit **toutes** les règles de ce document, plus celles de **`docs/multijoueur.md`**, à lire en entier avant d'écrire le cahier de conception. L'essentiel :

- `game.json` : `"multijoueur": true` et `"places"` (2 à 10, le même nombre que `places` dans les règles du jeu).
- Règles du jeu dans `<script id="jel-regles">` (`window.JEL_REGLES` : fonctions pures, au tour par tour, sans `Date` ni `Math.random`, hasard par `alea`), après le moteur commun `<script id="jel-multi">` (recopié par `node scripts/i18n-jeu.mjs --assembler <id>`, jamais à la main) et avant le code du jeu. Le jeu n'a toujours **aucun code réseau** : c'est le lanceur qui se connecte au serveur.
- Écran titre : « Jouer » (le premier bouton : 20 niveaux solo contre des robots, sauvegarde) et « Avec d'autres joueurs » (`data-multi="jouer"`, partie en ligne créée par `JEL_MULTI.creer`). Jouable entièrement hors ligne contre les robots.
- Salon d'attente en ligne, avant chaque manche : places (vrais joueurs, robots, chef), arrivées et départs, lancement automatique dans N s ; le chef (premier arrivé) a le bouton « Lancer la partie » (`data-multi="lancer"`, `partie.lancerManche()`).
- Robots crédibles et battables ; places montrées par une couleur ou un animal avec « Toi », robot ou vrai joueur ; **aucun nom tapé, aucun message entre joueurs**.
- **Pseudos** (`docs/consigne-amis.md`) : le pseudo d'un autre vrai joueur (`partie.sieges()[s].nom`, donné par le serveur) remplace le libellé « Joueur » dans les places, le salon, le tour en cours et le classement de fin de manche (`info.nom || libellé`, en `textContent`). Il se lit **en entier** sur 390 px, toutes les places occupées (16 caractères au plus) : jamais d'ellipse (`white-space: nowrap` + `text-overflow: ellipsis`) sur le nom ; deux lignes (`white-space: normal; overflow-wrap: anywhere`), police plus petite ou nom sous l'avatar. Le robot le vérifie.
- **Rejoindre un ami** : `"rejoindre": true` dans `game.json`, et à la fin de l'initialisation `if (window.JEL_MULTI && window.JEL_MULTI.invitation()) lancerEnLigne();` (ouverture directe du salon de la partie de l'ami ; `docs/multijoueur.md`, section 3 « Amis »).
- Contrôle : `node scripts/tester-multijoueur.mjs <id> --navigateur` jusqu'à « Multijoueur : tout est bon », et regarder les captures de `captures/multijoueur/<id>/` (dont le salon plein avec les pseudos, et « Rejoindre »).

### Jeux en temps réel (de 2 à 8 joueurs)

Exemples : `games/petites-planetes/` (prototype validé par le propriétaire), `games/serpentin/` (affrontement de 2 à 4), `games/bataille-des-cellules/` (partie privée par code), `games/nova-dominion/` (jeu de stratégie existant converti, cadrage, section 5), `games/le-dernier-sas/` (coopération, cadrage, section 17), `games/toboggan-turbo/` (course, cadrage, section 18), `games/rotors-rivaux/` (8 joueurs, cadrage, section 22), `games/volcan-boum/` (arène à 4 ou à 8 avec les pseudos du profil, cadrage, section 27). **La boucle de nuit en fabrique depuis le 17 décembre 2026** : ses jeux multijoueurs sont des jeux de fête en temps réel de 2 à 8 joueurs (`docs/cadrage-temps-reel.md`, section 14), d'après le modèle annoté **`docs/gabarit-temps-reel.md`**, à lire avant d'écrire le moindre code. Un jeu en temps réel suit toutes les règles de ce document, plus celles du cadrage :

- `game.json` : `"temps_reel": true`, sans `"multijoueur"` (le catalogue l'ajoute) ; `"places"` : joueurs d'une partie en ligne au plus, de 2 à 8 (2 si absent), égal aux vrais joueurs du plus grand mode (`tester-temps-reel.mjs` le vérifie) ; pour un jeu de la boucle, celui de l'idée.
- **Mode par défaut à plus de 2 places, pseudos** (modèle : `games/volcan-boum/` ; cadrage, sections 16, 26 et 27) : deux joueurs réunis ne partent pas d'eux-mêmes (bouton `#trLancer`), le groupe complet part seul. Pour montrer les pseudos du profil, le jeu ajoute `noms: 1` à la configuration de sa recherche et écoute lui-même les messages `jel-tr` du lanceur : `etat: 'attente'` (`noms` : un texte ou `null` par joueur réuni, `moi` : sa place) et `etat: 'trouve'` (`noms` : un texte ou `null` par camp) ; repli « Joueur <n> » ; jamais de texte libre entre joueurs.
- Plusieurs joueurs (facultatif, cadrage section 16) : `camps` = nombre de camps au plus, `modes` (`{ id: { equipes, robots } }`, le camp 0 toujours un vrai joueur) et `cartes` dans `JEL_SIM` ; écran « En ligne » avec le choix du mode (`data-act="trMode"`), de la carte et du niveau des robots ; partie contre les robots préparée par `JEL_TR.configMode` ; bouton « Lancer avec n joueurs » (`partie.lancer()`) quand au moins deux joueurs sont réunis ; `fin` donne l'équipe gagnante ; écran « Tu es éliminé » (regarder la suite ou quitter) quand la partie continue sans soi.
- Simulation dans `<script id="jel-sim">` (`window.JEL_SIM` : fonctions pures sur un état **entièrement entier** — ou, pour un jeu existant converti, en nombres à virgule calculés seulement avec + − × ÷ et `JEL_TR.flottant` (`flottants: true`, `exporter`, `importer`, `empreinte`) —, sans `Math.random`, `Date`, `performance`, minuterie ni fonction mathématique comme `Math.sin` ou `Math.sqrt` ; hasard par `alea`, tiré de l'état ; robot de 3 niveaux dans la simulation), après le moteur `<script id="jel-tr">` (recopié par `node scripts/i18n-jeu.mjs --assembler <id>`) et avant le code du jeu. Aucun code réseau dans le jeu.
- Écran titre : « Jouer » (parcours solo de 20 niveaux contre le robot) et « Jouer en ligne » (`data-tr="jouer"`) ; recherche de 15 s au plus avec compte à rebours et bouton « Jouer contre un robot maintenant » (`data-tr="robot"`, `partie.jouerRobot()`) ; partie contre le robot sans adversaire, hors connexion comme en ligne.
- Rendu en `requestAnimationFrame`, interpolé entre deux ticks (`partie.prec`, `partie.etat`, `partie.alpha()`), retour visuel immédiat de chaque ordre ; portrait et paysage.
- **Partie privée entre amis** (jeu d'affrontement, obligatoire depuis le 19 décembre 2026) : « Créer une partie privée » (`data-tr="creer"`) et « Rejoindre avec un code » (`data-tr="rejoindre"`) sur l'écran « En ligne », code de 4 caractères (`JEL_TR.codeSalon()`) affiché dans `#trCode`, saisi avec des touches à l'écran (`data-touche`), **jamais dans un champ de texte**, code inconnu signalé dans `#trCodeMessage` (modèle : `games/bataille-des-cellules/`).
- Contrôle : `node scripts/tester-temps-reel.mjs <id>` jusqu'à « Temps réel : tout est bon » (`--rapide` pendant le travail ; `--wrangler` et `--navigateur` pour les essais réseau, `--navigateur` bloquant dans la boucle de nuit ; code de sortie 2 : panne de l'outil, pas une faute du jeu).
- **Jeu coopératif** (tous les joueurs dans la même équipe contre la simulation ; modèle : `games/le-dernier-sas/`, cadrage, section 17) : un mode dont toutes les équipes sont égales, robots **coéquipiers** aux places libres, `fin` sans équipe gagnante (`gagnant: -1`), `essais: { cooperatif: true, ordres, variete }` dans `JEL_SIM` (le robot de contrôle vérifie alors que la partie entre robots finit par une défaite et que les robots de niveau 3 vont plus loin que ceux de niveau 1). « Jouer en ligne » y ouvre « Partie rapide » (`data-tr="rapide"`), « Créer une partie privée » (`data-tr="creer"`) et « Rejoindre avec un code » (`data-tr="rejoindre"`) : le code de salon (4 caractères, `JEL_TR.codeSalon()`) s'affiche dans `#trCode` et se saisit avec des touches à l'écran (`data-touche`), **jamais dans un champ de texte** ; bouton « Lancer avec n joueurs » `#trLancer`.
- **Jeu coopératif sans robots coéquipiers** (modèle : `games/casse-en-douce/`, cadrage, section 20) : `essais.placesVides: true` ; une place sans joueur reste vide (camp absent, `bot()` sans ordre), une partie sans aucun joueur doit finir seule, et les missions jouées par `essais.ordres` à 1, 2, 3 et 4 joueurs doivent toutes finir.
- **Jeu à rôles cachés** (modèle : `games/qui-a-jete-le-sort/`, cadrage, section 21) : `essais.rolesCaches: true` ; un seul mode où tous les camps sont dans la même équipe pour le moteur, `fin()` avec `gagnant: -1` et `camp` (le camp secret qui gagne), robots joués dans le pas de la simulation. Tout ce qui s'affiche passe par un filtre unique de l'état (ce que le joueur voit, entend ou sait), contrôlé par un test du jeu ; les robots restent cachés jusqu'au bilan ; aucun texte libre entre joueurs (phrases à boutons d'une liste fermée).

**Méthode de la boucle de nuit (recommandée pour tout nouveau jeu)** : les textes sont écrits à part, un fichier par langue, dans `i18n-jeu/<id>/` (dossier ignoré par git) :

```json
{ "meta":   { "title": "…", "description": "…", "titre_seo": "…", "description_seo": "…",
              "presentation": "…", "regles": "…", "competences": "…", "jaquette_alt": "…" },
  "textes": { "cle": "texte", "etoiles": { "one": "{n} étoile", "other": "{n} étoiles" } } }
```

1. Créer le jeu complet en français, avec tous ses textes dans `fr.json` (dans `meta`, d'abord `title` et `description`). Après chaque modification : `node scripts/i18n-jeu.mjs --assembler <id>` (range les textes dans `index.html`, crée au besoin le bloc et le module commun, recopie `meta` dans `game.json`).
2. Le jeu terminé et relu, écrire dans la `meta` de `fr.json` les textes de la page du jeu (`titre_seo`, `description_seo`, `presentation`, `regles`, `competences`, `jaquette_alt` : section 4), d'après le jeu fabriqué et son code. Puis `--assembler` et `node scripts/regles-seo.mjs <id>`, jusqu'à ce qu'il ne reste aucune ligne « ERREUR : <id> : fr : … ».
3. Écrire `en.json`, `es.json`, `pt.json` et `de.json` en lisant **seulement** `fr.json` (pas de relecture du code) : mêmes clés, mêmes `{variables}`, **toute** la meta traduite, avec les mêmes bornes de longueur dans chaque langue (reformuler, sans couper ni ajouter d'idée). Ton simple et vivant, pas de mot à mot.
4. `node scripts/i18n-jeu.mjs --assembler <id>`, puis `node scripts/check-i18n.js <id> --sans-site` jusqu'à « tout est bon », `node scripts/regles-seo.mjs <id>` jusqu'à « Textes SEO : tout est bon », et enfin `node scripts/verifier-seo.mjs <id>` jusqu'à « Référencement : tout est bon » (section 6). Une erreur de traduction ou de référencement se corrige dans les fichiers `.json`, jamais dans le code du jeu ni directement dans `game.json`.

**Retoucher seulement les textes de la fiche d'un jeu publié** (le jeu ne change pas) : écrire les champs à changer dans `i18n-jeu/<id>/<langue>.json` sous la forme `{ "meta": { "champ": "…" } }` (un champ absent ne change pas), puis `node scripts/i18n-jeu.mjs --meta <id>` : il range la meta dans `game.json` et pose `"maj"` à la date du jour, sans toucher à `index.html`. Ensuite, mêmes contrôles qu'au point 4.

## 4. La fiche `game.json`

```json
{
  "id": "nom-du-dossier",
  "title": "Titre du jeu",
  "description": "Une phrase qui donne envie de jouer (10 à 200 caractères).",
  "titre_seo": "Titre du jeu : ce qu'est le jeu, pour qui (50 à 60 caractères)",
  "description_seo": "Ce qu'on fait dans ce jeu et ce qui le rend amusant (140 à 160 caractères).",
  "presentation": "« À propos du jeu » : principe, univers, ce qui rend le jeu amusant (70 à 150 mots).",
  "regles": "« Comment jouer » : but, geste au doigt et touches du clavier, étoiles, nombre réel de niveaux (50 à 130 mots).",
  "competences": "logique, mémoire visuelle, anticipation",
  "jaquette_alt": "Ce que montre le dessin de la jaquette (40 à 125 caractères).",
  "i18n": {
    "en": { "title": "…", "description": "…", "titre_seo": "…", "description_seo": "…", "presentation": "…", "regles": "…", "competences": "…", "jaquette_alt": "…" },
    "es": { "title": "…", "description": "…", "titre_seo": "…", "description_seo": "…", "presentation": "…", "regles": "…", "competences": "…", "jaquette_alt": "…" },
    "pt": { "title": "…", "description": "…", "titre_seo": "…", "description_seo": "…", "presentation": "…", "regles": "…", "competences": "…", "jaquette_alt": "…" },
    "de": { "title": "…", "description": "…", "titre_seo": "…", "description_seo": "…", "presentation": "…", "regles": "…", "competences": "…", "jaquette_alt": "…" }
  },
  "genre": "puzzle",
  "genres_secondaires": ["aventure"],
  "univers": ["dinosaures"],
  "ages": "6+",
  "author": "Claude (agent)",
  "added": "AAAA-MM-JJ",
  "version": 1,
  "niveaux": 20,
  "etoiles": 60,
  "consignes": 2
}
```

- `id` : minuscules sans accents, chiffres et tirets ; identique au nom du dossier. Il ne change jamais : il sert dans l'adresse française de la page du jeu (`/jeux/<id>/`), les votes, le profil et le lanceur (`/play?id=<id>`).
- `slugs` : morceau d'adresse de la page du jeu dans les 4 autres langues (`/en/games/<slug>/`, `/es/juegos/<slug>/`, `/pt/jogos/<slug>/`, `/de/spiele/<slug>/`), tiré du titre traduit (minuscules sans accents, chiffres, tirets) : `{ "en": "pony-apples", "es": "…", "pt": "…", "de": "…" }`. **Posés automatiquement** par `node scripts/i18n-jeu.mjs --assembler <id>` (ou `node scripts/slugs-jeux.mjs <id>`), uniques dans leur langue, contrôlés par le robot. Ne jamais les écrire ni les changer à la main : une adresse publiée reste valable. S'il faut vraiment en changer un, garder l'ancien dans `"anciens_slugs": { "en": ["ancien"] }` (redirection 301).
- `classes` (facultatif) : classes de l'école élémentaire pour lesquelles le jeu est un bon exercice (`cp`, `ce1`, `ce2`, `cm1`, `cm2`), ex. `["ce1", "ce2"]` : le jeu figure sur les pages école (`/ecole/ce1/`, `/en/school/2nd-grade/`, `/de/schule/klasse-2/`). Posé par `node scripts/classes-jeu.mjs <id>` pour un jeu de calcul ou de mots, d'après son âge (6+ → CP et CE1, 7+ → CE1 et CE2…) ; jamais pour un jeu 13+. À ne pas confondre avec `niveaux` (nombre de niveaux du jeu).
- Les textes restent en français à la racine ; `i18n` donne leur traduction dans les 4 autres langues (obligatoire). `title` (60 caractères au plus) : titre de la carte et de la page du jeu. **Jamais d'article au début**, dans aucune langue : « Petit renard des neiges », « Little Snow Fox », « Pequeño zorro de las nieves », « Raposinho das neves », « Kleiner Schneefuchs » (en allemand, l'adjectif s'accorde sans l'article), et non « Le petit renard des neiges », « The Little Snow Fox »… Les articles à l'intérieur du titre restent (« Tour de Contrôle »). Le titre affiché dans le jeu (`<title>`, écran titre) suit la même règle. Contrôle : `scripts/regles-seo.mjs` (`scripts/titres-sans-article.mjs`), bloquant. `description` (10 à 200 caractères) : phrase courte de la carte du catalogue, reprise en accroche sous le titre de la page.
- `niveaux` : nombre de niveaux du jeu (20 au moins), égal à `window.JEL_NIVEAUX`.
- `etoiles` : étoiles possibles dans tout le jeu (ex. 20 niveaux × 3 = 60), le même nombre que `maxStars` du message « jeu terminé » (section 3, « Jeu terminé et étoiles ») ; absent pour un jeu sans étoiles. `sans_fin` : `true` pour un jeu qui ne se termine jamais (pas de message « jeu terminé »). Posés par `node scripts/etoiles-jeu.mjs`.
- `multijoueur` et `places` (jeu multijoueur seulement, section 3 « Jeux multijoueurs ») : `true` et le nombre fixe de places, de 2 à 10. Ils donnent l'étiquette « Multi » de la jaquette et la rubrique « Multijoueur » du catalogue. Un jeu de la boucle de nuit est multijoueur si et seulement si son idée l'est. `rejoindre` : `true` quand le jeu sait ouvrir la partie d'un ami (bouton « Rejoindre », `JEL_MULTI.invitation()`), obligatoire pour tout nouveau jeu multijoueur.
- `consignes` : `2` pour les jeux faits selon ces consignes (posé automatiquement par la boucle de nuit) ; le robot applique alors les règles des nouveaux jeux (20 niveaux, présentation obligatoire). Les jeux plus anciens n'ont pas ce champ.
- `version` : à augmenter quand `index.html` ou la jaquette changent (le numéro est dans leur adresse : les téléphones reprennent alors la nouvelle copie). Une retouche des seuls textes de `game.json` ne la change pas : elle met à jour `maj`.
- `maj` (facultatif, racine seulement) : date de la dernière modification du jeu ou de ses textes, `AAAA-MM-JJ`, jamais avant `added` ni dans le futur. Elle sert de date de mise à jour au sitemap (sinon `added`). `node scripts/i18n-jeu.mjs --meta <id>` la pose tout seul ; après une modification du jeu, la mettre à la date du jour.
- **Genres et univers : listes fermées.** Elles sont dans un seul fichier de référence, `public/taxonomie.js` (identifiant court sans accents, libellé affiché) ; on écrit dans `game.json` les **identifiants**, jamais un libellé ni un mot inventé. **Interdit de créer un genre ou un univers** : seul le propriétaire du site modifie ces listes. « `autre` » seulement si rien ne correspond : il n'est jamais affiché sur le site (ni filtre, ni page), le jeu reste trouvable par ses autres genres et univers. Le robot (`scripts/controle-taxonomie.mjs`, `validate-games.mjs`) refuse toute autre valeur, et les anciens identifiants retirés en octobre 2026 (`reflexes`, `tir`, `ferme`, `abstrait`…, table `ANCIENS_IDS` de `taxonomie.js`).
- `genre` : **obligatoire**, le genre principal (le cœur du jeu : comment on joue), un seul identifiant parmi les 13 (entre parenthèses, ce que chacun regroupe) :
  `puzzle` (puzzles, casse-tête, logique, labyrinthes), `memoire` (mémoire, paires, objets cachés, différences, observation), `quiz` (quiz et culture), `mots` (mots et lettres), `calcul` (calcul et nombres), `arcade` (arcade, réflexes, clic rapide, visée et tir sur cible), `plateforme` (plateforme), `course` (course, glisse, épreuves de vitesse), `aventure` (aventure, exploration, jeu de rôle et progression, combats d'adresse), `strategie` (stratégie, défense de tour, jeux de société et de cartes), `simulation` (simulation, soin, gestion et tycoon), `creation` (habillage, coloriage, dessin, bac à sable et construction), `musique` (musique et rythme), `autre` (rien d'autre ne correspond).
  Contenu pour enfants dans tous les genres : visée et duels sans violence réaliste (viser des cibles, endormir, esquiver) ; un jeu « 13+ » n'a pas cette limite (section 1).
- `genres_secondaires` : 0 à 2 autres genres de la même liste, seulement s'ils sont vraiment au cœur du jeu (liste vide `[]` sinon), différents du genre principal ; jamais `autre`. Le filtre d'un genre montre aussi les jeux où il est secondaire.
- `univers` : **obligatoire**, 1 ou 2 identifiants parmi les 12 (de quoi parle le jeu : son décor, ses personnages) :
  `animaux` (animaux de la ferme, sauvages, de compagnie ; pas les chevaux), `chevaux` (chevaux et poneys), `dinosaures` (dinosaures et préhistoire), `ocean` (océan, mer, plage, pirates), `nature` (nature, jardin, insectes, saisons et fêtes du calendrier), `fantasy` (magie, fées, dragons, monstres, contes et légendes), `espace` (espace, robots, futur), `monde` (pays, drapeaux, histoire, chevaliers et Moyen Âge), `ville` (ville et métiers, dont les métiers de la santé et le corps humain), `vehicules` (véhicules), `sport` (sport), `cuisine` (cuisine et nourriture), `autre` (seul : jeu sans décor figuratif, formes et couleurs).
- Le champ `tags` n'existe plus (remplacé par `univers`) : une fiche qui le garde est refusée.
- `ages` : âge minimum conseillé, au format `"6+"` (tuiles d'âge du catalogue : 4-6 ans, 7-9 ans, 10-12 ans, 13 ans et + ; pages d'âge du site ; « Conseillé dès 6 ans » sur la page du jeu). C'est le seul champ d'âge. Âges proposés par les formulaires : `AGES` de `public/taxonomie.js` (4+ à 10+, 12+, 13+). `"13+"` = jeu pour adolescents (section 1).
- `idee` : rempli par la boucle de nuit, `id` de l'idée de `idees.json` réalisée par ce jeu (à la fusion, l'idée passe dans `idees-archive.json`). Ne pas le modifier. Facultatif pour un jeu créé à la main.
- Jeu de la boucle de nuit : `genre`, `genres_secondaires`, `univers` et `ages` sont ceux de l'idée (si l'idée ne donne pas d'univers, de genres secondaires ou d'âge, l'agent les choisit). La vérification refuse un jeu dont l'entrée du catalogue ne correspond pas à son idée, ou qui sort des listes.
- **Idées de jeux** (`idees.json`, agent d'idéation) : mêmes listes, mêmes règles, âge dans le champ `ages` (« 6+ ») ; privilégier les combinaisons genre × univers encore peu couvertes par les jeux existants (`node scripts/idees.mjs catalogue` les liste). Les idées ajoutées par le propriétaire (source `humain`) restent toujours fabriquées en premier.

### Textes de la page du jeu (référencement)

Chaque jeu a sa page, générée au build dans les 5 langues (gabarit unique `gabarits/jeu.html`, adresses `/jeux/<id>/`, `/en/games/<id>/`…) : c'est elle que trouvent les moteurs de recherche, et son bouton « Jouer » ouvre le lanceur. Ses textes viennent de `game.json`, en français à la racine et traduits dans `i18n` :

| Champ | Où il apparaît | Bornes (dans chaque langue) | Ce qu'il dit |
| --- | --- | --- | --- |
| `titre_seo` | titre de l'onglet et du résultat de recherche (`<title>`), sans le nom du site | 50 à 60 caractères | commence par le nom du jeu (sans article au début), puis ce qu'il est (genre, univers ou âge) ; différent de `title` |
| `description_seo` | description du résultat de recherche, du partage sur les réseaux et des données structurées | 140 à 160 caractères | ce qu'on fait dans ce jeu et ce qui le rend amusant |
| `presentation` | « À propos du jeu » | 70 à 150 mots | principe, univers, ce qui rend le jeu amusant |
| `regles` | « Comment jouer » | 50 à 130 mots | le but ; le geste au doigt **et** les touches du clavier (ou la souris) ; comment on gagne des étoiles et comment on perd ; le nombre réel de niveaux |
| `competences` | « Ce que le jeu fait travailler : » | 20 à 160 caractères | 2 à 4 compétences séparées par des virgules, minuscule au début (sauf les noms en allemand), sans point final |
| `jaquette_alt` | texte de remplacement de la jaquette (lecteurs d'écran, recherche d'images) | 40 à 125 caractères | ce que montre le dessin, sans commencer par « Image de… » ni « Jaquette… » |

- Bloc de texte affiché (présentation + règles + compétences + ligne d'âge) : **150 à 300 mots** dans chaque langue.
- `titre_seo` et `description_seo` sont **uniques** : aucun autre jeu n'a les mêmes, dans aucune langue.
- Tout est tiré du jeu réellement fabriqué et de son code : nombre réel de niveaux (`window.JEL_NIVEAUX`), gestes et touches réellement gérés, étoiles telles que le code les calcule, âge de `ages`. Les textes décrivent **ce** jeu, et lui seul.
- Interdits : marque ou personnage existant, même pour comparer (liste `MARQUES` de `scripts/regles-seo.mjs`) ; formule passe-partout (« plonge dans », « des heures de », « petits et grands », « toute la famille »…) ; promesse fausse (mode, fonction ou contenu absent du jeu) ; chiffre non vérifié dans le code ; phrase reprise d'un autre jeu (dans la présentation, 10 mots identiques à la suite sont refusés ; dans les règles, où les commandes se décrivent souvent pareil, c'est un simple avertissement).
- Exemples : `titre_seo` « Potager Express : jeu de gestion de ferme gratuit dès 6 ans » ; `competences` « gestion de l'argent, organisation, rapidité de réaction » ; `jaquette_alt` « Carotte, tomate, fraise, potiron, maïs et salade dans six parcelles en bois, avec une poule, un lapin et une vache au soleil ».
- Règles et bornes : un seul fichier, `scripts/regles-seo.mjs`. En cas de doute, c'est lui qui a raison. `node scripts/regles-seo.mjs <id>` contrôle ces champs ; `node scripts/verifier-seo.mjs <id>` construit le site et contrôle la page du jeu (section 6).
- Un jeu dont les textes ne sont pas conformes a une page cachée aux moteurs de recherche (`noindex`, hors du sitemap). S'il a été ajouté à partir du 24 octobre 2026 (`REGLES_SEO_DEPUIS` dans `scripts/regles-seo.mjs`), il n'est **pas publié** du tout.

## 5. La jaquette et les images

- Image portrait 600 × 800 px : `cover.webp` (idéal, moins de 100 Ko), sinon `cover.png` ou `cover.jpg` (moins de 300 Ko).
- **Aucune image ne contient de texte** : ni la jaquette, ni les dessins du jeu (SVG, canvas) ; pas de titre, de lettre ni de chiffre dessinés. Les textes sont toujours écrits par `t()` (section 3), pour être traduits. Le site écrit le titre traduit en bandeau sur le bas de la jaquette.
- La jaquette est la **première chose que voit un joueur** : c'est elle qui donne envie de cliquer, ou pas. Une capture de l'écran titre (boutons masqués, beaucoup de vide, personnage minuscule, image trop sombre) ne suffit pas.

### L'affiche du jeu (obligatoire pour les jeux ajoutés depuis le 20 novembre 2026)

Le jeu dessine lui-même son affiche, avec ses propres dessins, quand `window.JEL_AFFICHE` est vrai. Le robot ouvre alors le jeu seul, en 600 × 800, et en tire la jaquette (`cover.jpg`).

- **Code** : à la fin de l'initialisation, `if (window.JEL_AFFICHE) { dessinerAffiche(); return; }` (ou l'équivalent) : ni écran titre, ni bouton, ni fenêtre, ni texte, ni son ; le bouton de langue est caché (`document.querySelectorAll('.jel-langue')`…). La scène remplit tout l'écran, redessinée au redimensionnement ; elle peut s'animer (la capture est faite après 2 secondes). `window.JEL_AFFICHE` est posé par le robot seulement : le jeu ne l'écrit jamais.
- **Composition**, comme l'affiche d'un film ou la jaquette d'un jeu vendu en magasin :
  - **un héros en grand** (personnage, animal, véhicule, créature) : 35 à 60 % de la hauteur, bien en vue, de face ou de trois quarts, avec une expression ou une pose qui raconte quelque chose ;
  - **un moment d'action** qui montre ce qu'on fait dans le jeu : le saut, le tir, la fusion, la course, l'objet qu'on attrape, l'ennemi qui arrive ;
  - **de la profondeur** : un premier plan (éléments plus grands, un peu coupés par le bord), le héros, un fond plus pâle ou plus flou ; rien de plat ni de vide ;
  - **de la lumière** : une source visible (soleil, lampe, magie, néon, lune), un contour clair sur le héros, des ombres ; une couleur d'accent vive qui attire l'œil ;
  - **cadrage** : l'essentiel entre 12 % et 75 % de la hauteur (en haut à gauche, le site pose ses badges ; en bas, le bandeau du titre sur environ 20 %) ; le bas reste un décor qui supporte un bandeau sombre ;
  - dessins du jeu **plus grands et plus détaillés** que pendant la partie si besoin (même style, mêmes personnages) ; jamais d'interface (score, jauge, boutons, flèches de commande).
- **Jeux pour adolescents (« 13+ »)** : ambiance de film, mais **lisible** : le sujet et la menace se voient (contre-jour, lampe, lueur, néon, éclair), une couleur vive tranche sur le sombre. Une image presque noire où l'on devine à peine le sujet ne donne envie à personne. Ni sang ni gore (section 1).
- **Contrôles** : le robot (`validate-games.mjs --browser`) exige l'affiche des nouveaux jeux et refuse une affiche qui montre un bouton, trop sombre (luminosité moyenne sous 45 sur 255), trop plate (contraste sous 22) ou trop vide (moins de 20 % de l'image occupée par des détails). L'agent créateur regarde son affiche (`captures/<id>/9-affiche.png`, faite par `validate-games.mjs --jouer` ; ou `node scripts/jaquette-sans-texte.mjs <id> --affiche`) et la reprend tant qu'elle ne donne pas envie ; la relecture la note (section 7).
- Jaquette d'un jeu sans affiche (anciens jeux) : capture de l'écran d'accueil, **textes masqués** (`node scripts/jaquette-sans-texte.mjs <id>`). Si la relecture voit du texte sur la jaquette d'un jeu par ailleurs bon, la boucle refait seulement la jaquette avec ce script.
- La jaquette sert aussi d'image de partage de la page du jeu (réseaux sociaux) si elle est en `.webp`, `.png` ou `.jpg` ; une jaquette `.svg` est alors remplacée par l'icône du site. Son texte de remplacement est `jaquette_alt` (section 4) : il décrit ce que montre la jaquette (l'affiche, ou l'écran d'accueil pour un jeu sans affiche).

### Images du jeu (obligatoires pour les jeux ajoutés depuis le 21 novembre 2026)

La jaquette est une affiche composée : pour que le joueur voie à quoi ressemble **vraiment** le jeu avant de le lancer, sa page montre 3 captures d'une vraie partie juste sous le bouton « Jouer » : deux sur un téléphone, une sur un ordinateur (choix du propriétaire, 19 novembre 2026). Sur téléphone, elles forment une bande qui défile au doigt (les deux images de téléphone, puis celle d'ordinateur à droite) ; sur ordinateur, les trois tiennent sur une ligne. Le jeu les prépare lui-même quand `window.JEL_APERCU` vaut 1, 2 ou 3 ; `node scripts/apercus-jeu.mjs <id>` ouvre alors le jeu seul, en anglais, sur un téléphone de 390 × 844 pour les images 1 et 2 et sur un écran d'ordinateur de 1280 × 720 pour l'image 3, et écrit `apercu-1.webp`, `apercu-2.webp` et `apercu-3.webp` dans le dossier du jeu.

- **Code** : à la fin de l'initialisation, `if (window.JEL_APERCU) { ouvrirApercu(window.JEL_APERCU); return; }` (ou l'équivalent) : le jeu saute l'écran titre, la fenêtre « Continuer », le tutoriel et toute fenêtre, et s'ouvre directement **en pleine partie**, avec sa **vraie interface** (score, vies, jauges, boutons de commande, comme pendant une partie) : 1 = début de partie (premier niveau, déjà en action), 2 = un niveau du milieu, 3 = un niveau avancé, avec une mécanique ou un décor qu'on ne voit pas au début, vu sur un écran d'ordinateur (le jeu remplit toute la largeur, section 3 « Ordinateur » ; jamais une colonne de téléphone entre deux bandes vides). L'état est posé par le code (niveau chargé, héros placé, quelques ennemis ou objets en vue, un score plausible) ; la boucle peut tourner, mais le joueur ne doit pas perdre ni gagner pendant les 2,5 secondes avant la capture (figer la partie après la mise en place, ou la mettre en pause sans montrer de fenêtre de pause). Aucun son. Rien n'est écrit dans la sauvegarde. `window.JEL_APERCU` est posé par le robot seulement : le jeu ne l'écrit jamais.
- **Ce que montrent les images** : un vrai moment de jeu, lisible et vivant (action en cours, plusieurs éléments du jeu), jamais l'écran titre, un menu, une fenêtre, un tutoriel, une pause, un écran de victoire ou de défaite ; 3 moments **différents** (niveau, décor, ennemis, mécanique). Contrairement à l'affiche, l'interface et ses textes sont permis (ils s'affichent en anglais).
- **Contrôles** : `node scripts/apercus-jeu.mjs <id>` (et `validate-games.mjs --browser`, qui les recapture) refusent un jeu sans `window.JEL_APERCU` (jeux ajoutés depuis le 21 novembre 2026), une image presque vide ou plate, deux images presque identiques, un bouton de menu (« Play », « Got it »…) visible ou une image de plus de 200 Ko. L'agent regarde ses 3 images (`games/<id>/apercu-*.webp`, ou `captures/<id>/10-apercu-*.png` faites par `validate-games.mjs --jouer`) et les reprend si elles ne donnent pas une idée juste du jeu ; la relecture le vérifie (section 7).
- Après un changement du jeu qui modifie ce qu'on voit, relancer `node scripts/apercus-jeu.mjs <id>` (et augmenter `version`).

## 6. Avant de proposer le jeu

```text
node scripts/apercus-jeu.mjs <id>                  (images du jeu de sa page : apercu-1.webp à apercu-3.webp)
node scripts/validate-games.mjs --jouer <id>      (ajouter --covers si le jeu n'a pas encore de jaquette)
node scripts/check-i18n.js <id> --rapport
node scripts/tester-sauvegarde.mjs <id> --captures (sauvegarde : écriture, reprise, effacement)
node scripts/regles-seo.mjs <id>                   (textes de la page du jeu, sans construire le site)
node scripts/verifier-seo.mjs <id>                 (construit le site, puis contrôle la page du jeu)
node scripts/tester-multijoueur.mjs <id> --navigateur  (jeu multijoueur seulement : docs/multijoueur.md)
```

Le robot ouvre le jeu dans un vrai navigateur, le joue 30 secondes au hasard et enregistre des captures d'écran dans `captures/<id>/` : regardez-les. Le résultat doit être « Tout est bon ». La vérification des traductions ouvre le jeu dans les 5 langues : elle doit finir par « tout est bon » ; relisez aussi les textes en dur qu'elle signale. Les textes de la page du jeu doivent donner « Textes SEO : tout est bon », puis le contrôle du référencement « Référencement : tout est bon » : seules les lignes « ERREUR » qui citent votre jeu bloquent, les lignes « attention » sur d'autres jeux sont à ignorer. Raccourcis : `npm run seo-textes -- <id>` et `npm run seo -- <id>`. Vérifiez ensuite la grille de la section 7, point par point.

## 7. Grille de validation

Avant d'être publié, chaque jeu de la boucle de nuit passe par la vérification automatique (`boucle-de-nuit.yml`, étape d) : le robot, puis un relecteur Claude qui suit cette grille. **Le jeu n'est publié que si tous les points bloquants sont respectés.** Sinon, l'agent créateur le répare une fois, puis il est revérifié. Encore trop moyen (plaisir ou beauté) : il est abandonné et son idée ne revient plus. Encore refusé pour une raison technique : l'idée est remise en attente (3 jeux refusés au plus par idée).

### Contrôles automatiques (robot)

| Point | Bloquant si… |
| --- | --- |
| Chargement | le jeu ne s'ouvre pas dans le lanceur, ou l'écran reste vide |
| Console | une erreur apparaît au démarrage ou pendant 30 secondes de partie au hasard |
| Téléphone | une erreur survient pendant la partie au toucher, sur un écran de 390 × 844 |
| Ordinateur | (jeux ajoutés depuis le 20 novembre 2026) pendant la partie, sur un écran de 1366 × 768, le jeu occupe moins de 70 % de la largeur : colonne de téléphone entourée de bandes vides (section 3, « Ordinateur ») |
| Affiche | (jeux ajoutés depuis le 20 novembre 2026) pas de `window.JEL_AFFICHE`, ou une affiche qui montre un bouton, trop sombre, trop plate ou trop vide (section 5, « L'affiche du jeu ») |
| Images du jeu | (jeux ajoutés depuis le 21 novembre 2026) pas de `window.JEL_APERCU`, images `apercu-1.webp` à `apercu-3.webp` absentes, presque vides ou plates, presque identiques, avec un bouton de menu visible, ou de plus de 200 Ko (section 5, « Images du jeu ») |
| Hors ligne | le jeu tente un appel réseau, ou ne marche pas avec le navigateur coupé du réseau |
| Fichiers | `game.json` incomplet ou invalide, jaquette absente ou trop lourde, `index.html` de plus de 2 Mo, fichier en trop |
| Niveaux | (jeux `"consignes": 2`) moins de 20 niveaux, `window.JEL_NIVEAUX` absent ou différent de `"niveaux"` dans `game.json`, présentation absente |
| Catalogue | le jeu manque au catalogue construit, ou son genre, ses univers et son âge ne sont pas ceux de son idée (`scripts/idees.mjs controler`) |
| Genres et univers | un genre, un genre secondaire ou un univers hors des listes fermées de `public/taxonomie.js`, ou l'ancien champ `tags` (`scripts/controle-taxonomie.mjs`) |
| Sauvegarde | module `save.js` absent, pas à jour ou pas appelé (`validate-games.mjs`), ou `scripts/tester-sauvegarde.mjs` signale un problème : rien d'écrit à la fermeture, pas de fenêtre « Continuer » avec une sauvegarde, « Continuer » qui ne ramène pas au niveau sauvegardé, effacement sans effet |
| Fin de partie | aucun appel à `window.FMG.reportEnd`, ou un appel sans la garde `if (window.FMG)` sur la même ligne (`validate-games.mjs`, section 3 « Fin de partie ») |
| Jeu terminé | aucun appel à `window.FMG.reportComplete` (sauf jeu `"sans_fin": true`), appel sans garde, étoiles envoyées sans `"etoiles"` dans `game.json` ou l'inverse (`validate-games.mjs`, section 3 « Jeu terminé et étoiles ») |
| Traductions | `scripts/check-i18n.js` signale une erreur : langue incomplète, clé manquante, valeur vide, `{variables}` différentes, titre, description ou présentation non traduits, erreur dans une des 5 langues (boucle de nuit et `validate.yml`) |
| Multijoueur | (jeu `"multijoueur": true`) `"places"` absent ou hors de 2 à 10, moteur `jel-multi` absent ou pas à jour, règles `jel-regles` absentes, impures (réseau, page, `Date`, `Math.random`…) ou différentes d'un appareil à l'autre, manche sans fin, remplacement robot / joueur ou départ d'un joueur qui casse la partie, robots imbattables ou toujours pareils, Worker qui refuse le jeu, jeu qui ne passe pas en ligne avec le faux serveur ou ne continue pas après une coupure, pseudos des autres joueurs non lus (`sieges()[s].nom`) ou coupés dans le salon plein ou à table pleine, `"rejoindre"` sans `JEL_MULTI.invitation()` ou « Rejoindre » qui ne mène pas au salon de l'ami (`scripts/tester-multijoueur.mjs <id> --navigateur`, `validate-games.mjs`) ; ou jeu multijoueur alors que son idée ne l'est pas, ou l'inverse (`scripts/idees.mjs controler`) |
| Temps réel | (jeu `"temps_reel": true`, `scripts/tester-temps-reel.mjs <id> --navigateur`) mot interdit ou nombre à virgule dans la simulation `jel-sim`, rejeu ou reprise différents, robots des 3 niveaux mal classés (le difficile bat le facile 80 % du temps au moins), camp 0 avantagé (équité), débuts de partie trop semblables, `"places"` différent des joueurs du plus grand mode, partie contre les robots absente ou trop lente sans réseau, pair-à-pair, relais, coupures ou partie privée par code (jeux ajoutés depuis le 19 décembre 2026) qui échouent ; ou jeu en temps réel alors que son idée ne l'est pas, ou l'inverse (`scripts/idees.mjs controler`) |
| Référencement | `scripts/verifier-seo.mjs <id>` signale une erreur sur ce jeu : texte de la page manquant ou hors bornes dans une des 5 langues (section 4), bloc de texte hors de 150 à 300 mots, marque protégée, titre ou description identique à celui d'un autre jeu, phrase de 10 mots reprise d'un autre jeu, page du jeu mal construite (titre, description, H1, liens, jeux similaires…) (boucle de nuit et `validate.yml`) |

### Relecture (Claude)

Points bloquants, vérifiés dans le code et sur les captures d'écran du robot (méthode du relecteur : `docs/boucle/relecture.md`) :

1. **Écran titre** : titre, consignes claires en une ou deux phrases, gros bouton « Jouer ».
2. **Tutoriel** : démonstration animée du geste au début, et à l'arrivée de chaque nouvelle mécanique.
3. **Pause et Rejouer** : bouton pause visible (et touche Échap ou P) qui fige vraiment le jeu ; « Rejouer » en fin de niveau et en fin de partie.
4. **Progression** : au moins 20 niveaux réellement différents (lus dans le code, pas seulement annoncés), et la difficulté augmente réellement.
5. **Mécaniques** : de vraies nouveautés (mécaniques, obstacles, ennemis, objectifs) au fil des niveaux, qui se combinent.
6. **Jeu complet** : un vrai jeu travaillé et riche, pas un prototype ni un jeu simpliste (niveaux copiés, écrans ou fonctions manquants, contenu maigre).
7. **Récompenses et progression** : score ou étoiles par niveau, sélection des niveaux débloqués ; sauvegarde avec `save.js` (section 3) : « Continuer » / « Nouvelle partie » au bouton Jouer, sauvegarde à chaque fin de niveau et à la fermeture (seulement pendant une partie) ; record et autres données dans `localStorage` à l'intérieur de `try { … } catch (e) { … }`.
8. **Contrôles** : jouable entièrement au doigt, et au clavier ou à la souris ; cibles tactiles d'au moins 44 px.
9. **Son** : sons Web Audio, bouton pour couper le son visible et mémorisé, aucun son avant la première action.
10. **Effets et fins de niveau** : retours visuels soignés ; écran de victoire et écran de défaite avec score, étoiles, record, « Niveau suivant » ou « Réessayer », et « Rejouer ». Chaque écran de fin appelle `window.FMG.reportEnd` (section 3, « Fin de partie ») au bon endroit, une fois par fin : `completed: true` à la victoire, `false` à la défaite, `level` = numéro du niveau joué (à partir de 1) ou score. Le message « jeu terminé » `window.FMG.reportComplete({ stars, maxStars })` (section 3, « Jeu terminé et étoiles ») part seulement quand tous les niveaux ont été gagnés, avec la somme des meilleures étoiles **gardées dans la sauvegarde** et le nombre possible égal à `"etoiles"` de `game.json`.
11. **Écran de téléphone et d'ordinateur** : sur les captures, rien de coupé, de caché ou d'illisible ; pas de défilement de la page. Sur ordinateur (`7-ordinateur.png`, `8-ordinateur-partie.png`), le jeu remplit l'écran : décor jusqu'aux bords, pas de colonne de téléphone entre deux bandes vides ou unies, rien de minuscule (section 3, « Ordinateur »).
12. **Contenu** : adapté à l'âge de `ages` (enfants ; jeu « 13+ » : tout est permis sauf les limites de la section 1, « Jeux pour adolescents », et l'écran titre dit « Conseillé dès 13 ans »), en français sans faute, création originale ; ni publicité, ni lien, ni achat, ni collecte de données (section 1).
13. **Langues** : aucun texte en dur ; les 5 langues présentes, justes et au ton enfant (adolescent pour un jeu « 13+ ») ; bouton de langue visible sans gêner le jeu ; rien ne déborde en allemand ; aucune image du jeu avec du texte (sections 3 et 5).
14. **Page du jeu** : les textes de référencement de `game.json` (`titre_seo`, `description_seo`, `presentation`, `regles`, `competences` ; en français, et au moins les nombres dans les traductions) sont fidèles au code : règles et gestes réels (doigt et clavier), nombre réel de niveaux, étoiles, âge cohérent avec `ages`. Ils décrivent **ce** jeu (pas un texte passe-partout), sans promesse fausse (mode, fonction ou contenu absent du jeu) ni marque ou personnage existant (section 4). Les longueurs sont déjà contrôlées par le robot.
15. **Multijoueur** (jeu `"multijoueur": true`, `docs/multijoueur.md` section 9, captures de `captures/multijoueur/<id>/`) : au tour par tour ; salon d'attente clair (places, chef, compte à rebours, bouton « Lancer la partie » du chef) ; robots crédibles et battables ; places montrées avec « Toi », robot ou vrai joueur, sans nom tapé ni message libre ; pseudo des autres vrais joueurs à la place de « Joueur » (places, salon, tour en cours, classement de fin) ; « Rejoindre » : `"rejoindre": true` et salon de la partie de l'ami ouvert tout seul ; arrivée et départ d'un vrai joueur visibles ; messages traduits (recherche de joueurs, robots locaux, connexion perdue) ; lisible et fluide sur téléphone avec toutes les places occupées ; 20 niveaux solo jouables hors ligne.
16. **Temps réel** (jeu `"temps_reel": true`, `docs/gabarit-temps-reel.md`, captures de `captures/temps-reel/`) : un geste simple et lisible au doigt ; chaque toucher suivi tout de suite d'un effet visible ; mouvements fluides (rendu interpolé entre `partie.prec` et `partie.etat`) ; chaque joueur repérable (« Toi ») même quand tous sont à l'écran ; robots crédibles, battables au niveau facile ; manche de 2 à 5 minutes qui finit toujours, bilan avec la place de chaque camp ; écrans en ligne clairs et traduits (recherche, salon, code, robots, connexion perdue, joueur parti) ; aucun texte libre ni champ de saisie ; 20 niveaux solo jouables hors ligne.
17. **Niveaux faisables** : le jeu contient son propre joueur automatique (contrat `window.JEL_ESSAI`, `docs/boucle/exigences.md`, section 3), et `node scripts/essai-jeu.mjs <id> --niveaux` l'a vu gagner **chaque** niveau dans un navigateur. Un niveau jamais gagné empêche la publication ; un joueur automatique qui triche (il change l'état du jeu, la vitesse ou l'objectif) aussi. Les premiers niveaux se gagnent du premier coup à l'âge visé.
18. **Plaisir et beauté** : deux notes de 0 à 10, avec l'échelle de `docs/boucle/exigences.md` (section 4), après avoir vraiment joué (`docs/boucle/essai.md`). Le jeu est publié à partir de **7 en plaisir et 6,5 en beauté** (décision du propriétaire du 23 décembre 2026 : « encore moyen après correction : abandonné »).

À part, non bloquant pour le jeu : **la jaquette** ne contient aucun texte, aucune lettre, aucun chiffre (et, pour un jeu « 13+ », ni sang ni gore : section 1). Sinon, la boucle refait seulement la jaquette (section 5). Le relecteur la **note aussi de 0 à 10 sur l'envie de cliquer** (héros en grand, action, profondeur, lumière, lisibilité en petit, section 5) : la note et ce qui manque figurent dans le commentaire de la pull request.

Conseils (non bloquants, notés dans la relecture) : de quoi jouer 15 minutes ; texte de la jaquette (`jaquette_alt`) qui correspond bien à ce qu'elle montre.
