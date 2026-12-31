# Gabarit d'un jeu de fête en temps réel (boucle de nuit)

> Pour l'agent créateur de la boucle de nuit (idée `"temps_reel": true`), pour le relecteur et pour toute IA qui crée un jeu en temps réel de 2 à 8 joueurs.
> C'est un résumé pratique, tiré de `games/serpentin/` (affrontement à 2 ou 4, 230 Ko : simulation, robots, recherche, bandeau réseau) et de `games/bataille-des-cellules/` (partie privée par code). Les règles complètes sont dans `docs/cadrage-temps-reel.md` (sections 2, 5 à 8, 10, 16 et 17) et dans `CONSIGNES-JEU.md` (« Jeux en temps réel ») : en cas de doute, ce sont elles qui comptent.
> Ne lis pas les modèles en entier : cherche dedans ce dont tu as besoin (`grep -n "partie\." games/serpentin/index.html`, `sed -n …`).

## 1. Ce qu'on vise

- **Un jeu de fête** : de 2 à 8 joueurs (`"places"` de `game.json`), une manche de 2 à 5 minutes, un geste simple (toucher, glisser ou maintenir ; souris ou clavier sur ordinateur), compris en 10 secondes, sans aucun texte échangé entre joueurs (ni chat, ni nom libre).
- **Amusant seul** : 20 niveaux contre des robots (objectifs variés, une nouveauté tous les 2 ou 3 niveaux), étoiles, sauvegarde, comme tout nouveau jeu. Hors connexion, tout le solo marche.
- **En ligne** : partie rapide (recherche de 15 s au plus, puis robots aux places libres) et partie privée entre amis par un code de 4 caractères.
- **Aucun code réseau dans le jeu** : le moteur commun (`jel-tr`) et le lanceur du site font tout. Le jeu donne ses ordres et dessine l'état.

## 2. Le fichier `index.html`

Ordre des blocs dans la page :

```html
<title>…</title>
<script type="application/json" id="jel-i18n-textes" data-coin="…">…</script>  <!-- textes des 5 langues (--assembler) -->
<script id="jel-i18n"></script>         <!-- module de traduction, recopié par i18n-jeu.mjs -->
<script id="jel-sauvegarde"></script>   <!-- save.js, recopié par i18n-jeu.mjs -->
<script id="jel-tr"></script>           <!-- moteur temps réel, recopié par i18n-jeu.mjs -->
<script id="jel-sim">window.JEL_SIM = (function () { … })();</script>   <!-- la simulation (section 3) -->
<script>/* le code du jeu : écrans, rendu, commandes (sections 4 à 6) */</script>
```

- Pose `"temps_reel": true` dans `game.json` **avant** le premier `node scripts/i18n-jeu.mjs --assembler <id>` : c'est ce champ qui fait recopier le moteur dans `jel-tr` (le bloc est ajouté juste après `jel-sauvegarde` s'il manque). Ne recopie jamais le moteur à la main.
- `game.json` : `"temps_reel": true`, `"places": <2 à 8>` (joueurs d'une partie en ligne au plus), **jamais** `"multijoueur"` (le catalogue l'ajoute seul), plus les champs habituels (`"consignes": 2`, `"niveaux": 20`, `"etoiles"`).
- Le jeu reste un seul fichier, sans ressource externe, moins de 2 Mo (un jeu 2D bien fait pèse de 200 à 300 Ko).
- **Image et sons** : les ateliers communs (`docs/boucle/moteurs.md`) conviennent aussi au temps réel. Ils servent **seulement au dessin et au son**, dans le dernier bloc ; rien d'eux dans `jel-sim` (ni `THREE`, ni `JEL_3D.hasard`, ni `Math.sin` : le serveur fait tourner ce bloc sans page). Dans `M.boucle`, le dessin place chaque chose entre `partie.prec` et `partie.etat` (`partie.alpha()`) ; particules, secousses et sons partent quand l'état change d'un tick à l'autre (un score qui monte, un joueur touché). Jamais `M.figer`, `M.ralenti` ni `M.pause` : la partie continue chez les autres.

## 3. La simulation (`jel-sim`)

Tout ce qui décide de la partie est dans `window.JEL_SIM` : les mêmes ordres donnent le même état sur tous les appareils et sur le serveur, qui recopie ce bloc. Le reste du jeu ne fait que dessiner.

### Règles strictes (contrôlées par `tester-temps-reel.mjs`)

- **État entièrement entier** : objets et tableaux simples, nombres entiers seulement (positions en unités fines, par exemple 1 pixel = 16 unités ; angles en 256 directions avec une table de sinus × 1024 écrite en dur). Pas de `Map` ni de `Set` dans l'état (permis comme variables de travail).
- **Interdits dans le bloc** : `Math.random`, `Date`, `performance`, minuteries, `requestAnimationFrame`, `Math.sin`, `cos`, `sqrt`, `pow`, `atan2`, `hypot`… et `**`, `document`, `localStorage`, `fetch`, `parent`, `top`, `eval`, `for … in`. Permis : `Math.floor`, `trunc`, `min`, `max`, `abs`, `imul`, une racine entière écrite à la main.
- **Hasard** : seulement par l'argument `alea` de `pas` et de `bot` (fonction de 0 inclus à 1 exclu), ou par une suite tirée de l'état (`e.a`, comme Serpentin), jamais ailleurs.
- **Fonctions pures** : `depart`, `pas`, `bot` et `fin` ne lisent rien d'autre que leurs arguments.

### Squelette

```js
window.JEL_SIM = (function () {
  'use strict';
  // Hasard du départ : mulberry32 sur e.a (même suite que le moteur).
  function tir(e) {
    var a = ((e.a >>> 0) + 0x6D2B79F5) >>> 0; e.a = a;
    var t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }
  function al(e, n) { return n > 1 ? tir(e) % n : 0; }

  var CARTES = ['plage', 'volcan', 'glace'];          // arènes de la partie en ligne
  var NIVEAUX = [ /* 20 objets : objectif, durée, nombre et niveau des robots, nouveauté… */ ];

  // config d'une partie en ligne ou entre robots : { ligne: 1, mode, carte, niveau, camps, ctl }
  // (JEL_TR.configMode) ; ctl[c] : 0 = un joueur, 1 à 3 = un robot de ce niveau.
  // config d'un niveau solo : celle que le jeu passe à partie.local (ici { sol: <niveau> , camps, ctl }).
  function depart(graine, config) {
    config = config || {};
    var e = { a: graine >>> 0, k0: 0 /* … */ };
    if (config.ligne === 1 || !Number.isInteger(config.sol)) {
      e.nc = Number.isInteger(config.camps) ? config.camps : (config.ctl || [0, 0]).length;   // camps de cette partie
      e.carte = Math.max(0, CARTES.indexOf(config.carte));
      // … placer les camps de façon équitable (symétrie), durée fixe (ex. 1 800 ticks = 3 min) …
    } else {
      // … niveau solo NIVEAUX[config.sol] …
    }
    return e;
  }
  function pas(e, alea) { /* avance d'un tick : déplacements, collisions, points, apparitions */ }
  function fin(e) {
    // null tant que la partie continue ; sinon
    // { gagnant: <camp ou équipe, -1 en cas d'égalité>, scores: [un par camp], raison: '…', etoiles: 1 à 3 (solo) }
    return null;
  }
  return {
    camps: 8,                                   // camps au plus (2 à 8)
    periodeBot: 2,                              // les robots jouent un tick sur 2
    reglages: { tickMs: 100, delaiEntree: 2 },  // 100 ms par tick ; 50 ms et delaiEntree 1 pour un jeu très nerveux
    modes: {                                    // le premier mode sert quand rien n'est choisi
      duel:  { equipes: [0, 1], robots: [] },
      fete4: { equipes: [0, 1, 2, 3], robots: [] },
      fete8: { equipes: [0, 1, 2, 3, 4, 5, 6, 7], robots: [] }
    },
    cartes: CARTES,
    depart: depart,
    valide: function (e, camp, o) { /* l'ordre o est-il bien formé et permis pour ce camp ? (entiers seulement) */ return false; },
    ordre: function (e, camp, o) { /* appliquer l'ordre (déjà validé) à l'état */ },
    pas: pas,
    bot: function (e, camp, niveau, alea) { /* robot de niveau 1, 2 ou 3 : renvoie une liste d'ordres */ return []; },
    fin: fin,
    essais: { parties: 10, equite: 30, variete: function (e) { return [/* ce qui distingue deux débuts de partie */]; } }
  };
})();
```

- **Ordres** : tableaux de quelques entiers (`[1, direction, turbo]` dans Serpentin). Un ordre ne part que **quand il change** (au plus un par tick et par joueur ; Serpentin en envoie deux pour un virage franc) : le relais garde 20 messages par seconde et par joueur au plus, et chacun compte dans le quota gratuit.
- **Réactivité** : un ordre n'agit qu'après le trajet du réseau. Pour un jeu d'adresse, dessine le personnage du joueur en avance, d'après ses propres ordres (`pointsDuJoueur`, `prolonger` et `suivreOrdres` dans Serpentin : même fonction de déplacement que la simulation, retard mesuré, 200 ms au plus). C'est du dessin seul : la simulation décide toujours des chocs.
- **`modes`** : chacun pour soi (`equipes` toutes différentes) ou par équipes (`[0, 0, 1, 1]`). `robots` liste les camps toujours tenus par un robot (aucun pour un jeu de fête). Le camp 0 est toujours un vrai joueur. Le testeur joue une partie à 3 joueurs (pair-à-pair en étoile, puis relais) si un mode a 3 camps, et une partie à 4 places lancée à 2 si un mode a 4 camps : un jeu de 3 places ou plus gagne à avoir ces deux modes.
- **Cartes symétriques** : en ligne, chaque camp part dans les mêmes conditions (angle, distance, objets autour). Le testeur mesure l'**équité** : entre deux robots moyens, le camp 0 doit gagner entre 35 et 65 % des parties.
- **Robots** (`bot`) : de vrais adversaires, pas du hasard. Le testeur exige que le difficile batte le facile 80 % du temps, le moyen 65 %, et que le difficile ne perde pas contre le moyen. Le facile doit rester battable par un enfant ; donner aux robots des défauts humains (réaction en retard, erreurs de visée), jamais des informations cachées. Les robots ne sont jamais présentés comme des joueurs (pas de faux pseudo).
- **`essais`** : `parties` et `equite` réduisent le nombre de parties d'essai d'un jeu long ; `variete(e)` renvoie ce qui distingue deux débuts de partie (6 graines doivent donner au moins 5 débuts différents) ; `ordres(etat, camp, alea, paisible)` (facultatif) donne les ordres d'un joueur d'essai si ceux d'un robot ne suffisent pas.
- **Fin** : une partie en ligne finit toujours (durée fixe, ou dernier en vie) ; le testeur fait jouer des robots jusqu'au bout dans chaque mode.
- **Coût** : viser moins de 2 ms par tick en Node avec tous les camps (Serpentin : 1,7 ms à 4 ; Rotors Rivaux : 0,05 ms à 8) et un instantané (état exporté) de moins de 50 Ko (Serpentin : 30 Ko).

## 4. La partie, côté jeu

```js
var SIM = window.JEL_SIM, TR = window.JEL_TR;
var partie = TR.creer({ sim: SIM, surEvenement: surEvenement });

// Niveau solo : sur l'appareil, sans réseau.
partie.local({ graine: graine, config: { sol: i, camps: 4, ctl: [0, 2, 2, 1] }, camp: 0 });

// En ligne : partie rapide (recherche de 15 s, puis robots aux places libres).
var choix = { mode: reglages.mode, carte: reglages.carte, niveau: reglages.robot };   // carte '*' : au hasard
partie.chercher({ config: choix, repli: { graine: graine, config: TR.configMode(SIM, choix, 1, graine), camp: 0 } });

// Partie privée : le même appel, avec le code de salon.
choix.salon = TR.codeSalon(); choix.creer = 1;      // celui qui crée le salon
choix.salon = codeTape;                              // celui qui le rejoint (4 caractères de TR.ALPHABET_SALON)
```

- Les graines du jeu (`(Math.random() * 2147483647) | 0 || 7`) sont tirées **hors** de la simulation : c'est permis dans le code du jeu.
- Commandes : `partie.ordre([…])` (mon ordre ; le moteur l'envoie et l'applique au bon tick), `partie.lancer()` (« Lancer avec n joueurs », dès 2 joueurs réunis), `partie.jouerRobot()` (« Jouer contre des robots maintenant »), `partie.pause(oui)` (solo seulement), `partie.quitter()`, `partie.attente()`.
- Lecture : `partie.mode` (`'arret'`, `'recherche'`, `'connexion'`, `'local'`, `'en-ligne'`, `'fin'`), `partie.camp` (mon camp), `partie.etat` (tick courant), `partie.prec` (tick précédent), `partie.alpha()` (de 0 à 1), `partie.resultat`. `TR.placesHumaines(SIM, mode).length` donne le nombre de joueurs d'un mode.
- Événements (`surEvenement(e)`), à traiter tous :

| `e.type` | Ce qu'il faut faire |
| --- | --- |
| `recherche` (`reste`, `n`, `max`) | compte à rebours (`reste` en ms) et « n joueurs sur max » ; montrer `#trLancer` dès `n >= 2` |
| `connexion` | « Connexion… » ; cacher `#trLancer` |
| `debut` (`mode`, `raison`) | entrer en jeu ; `mode === 'local'` : partie contre des robots, dire pourquoi (`raison` : `personne`, `hors-ligne`, `budget`, `site`…, rien pour `choix`) |
| `controle` (`camp`, `niveau`) | un autre joueur est parti (robot à sa place) ou revenu : petit message |
| `reseau` (`qui`, `ok`, `fin`) | bandeau `#reseau` : « Connexion perdue… » (`qui === 'moi'`) ou « Un joueur a un problème de réseau » ; caché quand `ok` |
| `info` (`code`) | `coupe` : on continue contre des robots ; `reconnecte` : on est revenu ; `budget` : serveur trop chargé |
| `salon` (`raison`) | partie privée refusée : `inconnu` (code faux : revenir au pavé avec un message), `pris` (en créer un autre) |
| `attente` (`n`) | réponse à `partie.attente()` : au bilan, proposer « Un joueur cherche une partie, l'affronter ? » |
| `fin` (`resultat`) | bilan (une seule fois) : solo → étoiles, sauvegarde, `FMG.reportEnd` ; en ligne → classement de tous les camps |

## 5. Écrans et marqueurs (lus par le robot de contrôle)

Le testeur clique sur ces éléments dans le vrai jeu : garde exactement ces attributs.

- Écran titre : « Jouer » (les 20 niveaux) et « Jouer en ligne » `data-tr="jouer"`.
- Écran « En ligne » : un bouton par mode `data-act="trMode" data-v="<id du mode>"` (libellé : « 2 joueurs », « jusqu'à 4 », « jusqu'à 8 »), carte `data-act="trCarte"` (`'*'` = au hasard), niveau des robots `data-act="trNiveau"` ; puis « Partie rapide » `data-tr="chercher"`, « Créer une partie privée » `data-tr="creer"`, « Rejoindre avec un code » `data-tr="rejoindre"`. Le jeu se souvient du dernier choix (`try { localStorage… } catch {}`).
- Salon (recherche ou partie privée) : titre, compte à rebours, « n joueurs sur max », le code en grand dans `#trCode` (partie privée), bouton `#trLancer` (classe `hidden` tant qu'il n'y a pas 2 joueurs ; texte « Lancer avec n joueurs »), « Jouer contre des robots maintenant » `data-tr="robot"` (`partie.jouerRobot()`), « Annuler » (`partie.quitter()`).
- Code de salon : **jamais de champ de texte**. Pavé de touches à l'écran, une par lettre de `TR.ALPHABET_SALON`, avec `data-touche="<lettre>"`, la saisie affichée en `····`, « Effacer », message d'erreur dans `#trCodeMessage`. La 4e lettre lance la recherche.
- Bandeau `#reseau` pendant la partie (texte, caché par défaut).
- Bilan en ligne : la place et le score de chaque camp (« Toi », « Joueur 2 »… ; les robots ne sont dits robots qu'ici), « Rejouer en ligne », « Menu ».

## 6. Rendu et commandes

- Rendu en `requestAnimationFrame`, **interpolé** entre `partie.prec` et `partie.etat` avec `partie.alpha()` : sans cela, le jeu saccade (10 images par seconde).
- **Retour immédiat** : au toucher, montrer tout de suite l'effet attendu (flèche, halo, son), même si l'ordre ne s'applique qu'au tick suivant.
- Chaque joueur se voit au même endroit de l'écran ou suivi par la caméra, toujours repérable (couleur et contour à lui, « Toi » au-dessus au début).
- Portrait et paysage ; sur ordinateur, l'arène remplit l'écran (règle « Ordinateur » de `CONSIGNES-JEU.md`).
- Pas de pause en ligne (le menu propose « Quitter la partie » : un robot prend la place). En solo, pause quand la page est cachée.
- `FMG.reportEnd` à chaque fin (solo et en ligne), `FMG.reportComplete` quand les 20 niveaux sont gagnés, `JEL_SAVE` pour les niveaux et les étoiles : comme tout jeu.
- `window.JEL_AFFICHE` et `window.JEL_APERCU` : comme tout jeu. Pour une image de partie en cours, `partie.local(…)` puis `partie.pause(true)` (voir la fin du code de Serpentin).

## 7. Textes

Tous les textes passent par `t('cle')`, en 5 langues, avec les autres textes du jeu (`i18n-jeu/<id>/fr.json`…). Clés habituelles, à nommer comme tu veux : jouer en ligne, partie rapide, créer, rejoindre, code (aide : « Donne ce code à tes amis »), code inconnu, recherche (« Recherche de joueurs… », « {n} s »), joueurs réunis (« {n} joueurs sur {max} »), « Lancer avec {n} joueurs », jouer contre des robots maintenant, connexion, raisons du jeu contre les robots (personne, hors ligne, serveur chargé, site de test), un joueur est parti ou revenu, problème de réseau (moi, un autre joueur), reconnecté, toi, « Joueur {n} », robot, bilan (victoire, défaite, égalité, place).

## 8. Contrôles

1. `node scripts/tester-temps-reel.mjs <id> --rapide` pendant le travail (simulation, robots, équité, Worker simulé) ;
2. `node scripts/tester-temps-reel.mjs <id> --navigateur` avant de finir, jusqu'à « Temps réel : tout est bon » (partie contre les robots en moins de 16 s sans réseau, pair-à-pair, relais, partie à 3, coupures). Code de sortie : 0 tout est bon, 1 un problème du jeu (à corriger), 2 une panne de l'outil (rien n'est décidé sur le jeu) ;
3. puis les contrôles de tout jeu (`validate-games.mjs --jouer`, `tester-sauvegarde.mjs`, `check-i18n.js`, `verifier-seo.mjs`).

4. `node scripts/essai-jeu.mjs <id> --niveaux` : le robot moyen, mis à ta place, gagne les 20 niveaux solo (ci-dessous).

**Joueur automatique** (`window.JEL_ESSAI`, `docs/boucle/exigences.md`, section 3). En temps réel, il tient en quatre lignes, puisque le robot existe déjà :

```js
// Au lancement d'un niveau solo : le camp 0 est tenu par le robot moyen, sans tutoriel.
partie.local({ graine: …, camp: 0, config: { sol: i, camps: 2, ctl: [window.JEL_ESSAI ? 2 : 0, 0] } });
if (!window.JEL_ESSAI && niv.nouveau) ouvrirTuto(niv.nouveau);
// À la fin d'un niveau solo, avant FMG.reportEnd :
window.JEL_ESSAI_ETOILES = nb;
// À la fin de l'initialisation, après JEL_AFFICHE et JEL_APERCU :
if (window.JEL_ESSAI) lancerNiveau(window.JEL_ESSAI - 1);
```

La graine d'un niveau contient un tirage `Math.random()` : l'outil le change à chaque essai. Le robot doit savoir poursuivre **l'objectif du niveau** (ramasser, survivre, toucher la cible…), pas seulement battre l'adversaire : sinon il perd des niveaux qu'un joueur gagnerait.

Pièges vus dans les jeux existants :

- un nombre à virgule glissé dans l'état (division sans `Math.floor`) : rejeu différent d'un appareil à l'autre ;
- un ordre envoyé à chaque image au lieu d'à chaque changement : débit dépassé en relais ;
- `#trLancer` jamais montré, ou montré dès 1 joueur ;
- un robot facile imbattable, ou un difficile qui perd contre le moyen ;
- une partie en ligne qui ne finit jamais quand tout le monde est éliminé ;
- un départ où le camp 0 est avantagé (équité).
