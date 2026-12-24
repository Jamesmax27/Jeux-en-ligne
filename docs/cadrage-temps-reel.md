# Multijoueur en temps réel — cadrage (prototype : stratégie temps réel 1 contre 1)

> État : **proposition à valider par le propriétaire** (12 novembre 2026). Aucun code n'est écrit avant sa validation.
> À lire avec `docs/multijoueur.md` (multijoueur tour par tour, qui doit continuer à marcher sans régression) et `CLAUDE.md`.
> Coûts mesurés : `docs/couts-temps-reel.md`, rédigé à l'étape 6 (section 12), une fois une vraie partie de 15 minutes mesurée.
>
> **Modes à plusieurs (12 novembre 2026, demande du propriétaire)** : de 2 à 8 camps par partie (2 à 4 vrais joueurs dans Nova Dominion), chacun pour soi, équipes, joueurs contre des robots, choix de la carte : **section 16**.
>
> **Jeu coopératif et partie privée (14 novembre 2026, demande du propriétaire)** : « Le Dernier Sas », jeu de tir en coopération à 2, 3 ou 4 contre la simulation ; partie privée par code de salon ; ordres groupés d'un jeu d'action : **section 17**.
>
> **Jeu de course (15 novembre 2026, demande du propriétaire)** : « Toboggan Turbo », course de bouées en 3D à 2 ou 4 joueurs, les autres bouées tenues par des robots : **section 18**.
>
> **Boucle de nuit (17 décembre 2026, décision du propriétaire)** : les jeux multijoueurs de la boucle sont des jeux de fête en temps réel de 2 à 8 joueurs : **section 14** ; modèle annoté pour l'agent créateur : `docs/gabarit-temps-reel.md`.
>
> **Décisions du propriétaire (12 novembre 2026)** : pair-à-pair accepté, avec l'adresse IP visible par l'autre joueur et un paragraphe dans la politique de confidentialité (section 11, point 1) ; prototype « Petites planètes » (vaisseaux-graines qui colonisent des planètes et leurs lunes, univers `espace`, genre `strategie`, 7+) ; jeu publié dans le catalogue dès la fusion (section 11, point 7).

## 1. Le multijoueur existant, en résumé

Lu dans `docs/multijoueur.md`, `multijoueur/src/*.js`, `public/multijoueur/*.js` et `public/play.js`.

| Brique | Ce qu'elle fait aujourd'hui |
| --- | --- |
| Worker `fmg-multijoueur` (`multijoueur/src/index.js`) | `GET /etat`, `GET /ws` (contrôle du site d'origine, du jeu, de l'empreinte SHA-256 des règles et du `PROTOCOLE`), `GET /partie` (rejoindre un ami), `/presence`. Domaine `multi.freemicrogames.com`, déployé depuis `main` par `multijoueur.yml`. |
| Durable Object « Accueil » (`accueil.js`, un seul) | Répartit les joueurs : partie du jeu la plus remplie sans être pleine, sinon nouvelle partie ; limite globale `MAX_JOUEURS` (80). Une écriture par appel. |
| Durable Object « Partie » (`partie.js`, un par partie) | L'arbitre. WebSocket **Hibernation** (`acceptWebSocket`, `ping`/`pong` automatique), **aucune minuterie**, une seule alarme (temps laissé à un joueur, salon de 90 s, veille de 15 min). Une ligne écrite par message reçu. Limites : 4 000 caractères par message, 30 messages par 10 s. Plus aucun joueur → `deleteAll`. Ticket signé (profil, pseudo) et résultats de manche envoyés au site. |
| Durable Object « Presence » (`presence.js`) | Présence des amis (hors sujet ici, mais il consomme le même quota). |
| Moteur commun `jel-multi` (`public/multijoueur/moteur.js`, protocole 2) | Le **même fichier** tourne dans le jeu, dans le Worker et dans les tests. `Arbitre` : places, robots, coups, manches, salon et chef. `Partie` (côté jeu) : connexion par le lanceur, repli en solo après 6 s, bascule en solo au même point si la connexion coupe. Hasard reproductible `mulberry32`, graine envoyée avec chaque coup. |
| Règles d'un jeu (`jel-regles`) | Fonctions pures `depart`, `aQui`, `valide`, `jouer`, `bot`, `fin`, état en JSON, recopiées dans le Worker par `scripts/multijoueur.mjs` (`src/jeux.js`, empreinte comparée à la connexion). |
| Robots | Toute place vide est un robot, dès le salon. Un arrivant prend la place d'un robot, un partant la rend. Le serveur calcule d'un coup tous les coups des robots jusqu'au tour d'un vrai joueur, les appareils les affichent espacés de `delaiBot`. |
| Lanceur (`public/multijoueur/lanceur.js`) | Le jeu, dans un cadre isolé sans aucun accès réseau (`CSP_JEU` : `connect-src 'none'`), demande la connexion par `postMessage` (`jel-multi`). Le lanceur ouvre le WebSocket, passe les messages dans les deux sens, ferme la connexion après 60 s de page cachée. Sites permis : `SITES_MULTI` de `config.js` ; ailleurs, robots locaux. |
| Contrôles | `scripts/tester-multijoueur.mjs` : règles pures, parties simulées, Worker avec de faux Durable Objects, `--navigateur` (faux serveur). Aucun test avec `wrangler dev` aujourd'hui ; `wrangler` n'est pas installé dans le dépôt (`npx` au déploiement). |

Pourquoi ce modèle ne suffit pas au temps réel : il ne connaît que des coups à tour de rôle (`aQui` désigne une seule place) et n'a aucune horloge (c'est ce qui le rend presque gratuit). Une stratégie temps réel demande une horloge commune à 10 ticks par seconde et des ordres simultanés.

## 2. Principes retenus

1. **La partie contre un robot est le cas normal.** Elle tourne à 100 % sur l'appareil, sans aucune requête pendant la partie, et démarre en moins de 16 s (15 s de recherche au plus), tout de suite hors connexion.
2. **Une seule simulation déterministe**, la même partout : sur l'appareil, chez l'autre joueur et dans le Durable Object en mode relayé. Seuls les ordres circulent.
3. **Une seule horloge par partie, à trois endroits possibles** (idée centrale du cadrage) : un « cadenceur » unique, écrit une fois dans le moteur commun, qui numérote les ticks, horodate les ordres (tick courant + délai d'entrée) et diffuse un paquet par tick. Il tourne :
   - sur l'appareil en partie contre le robot ;
   - chez l'un des deux joueurs en pair-à-pair (le « pair horloge ») ;
   - dans le Durable Object en mode relayé.
   Le code des clients est donc le même dans les trois cas : ils reçoivent des paquets de ticks et les jouent. C'est ce qui rend la bascule pair-à-pair → relayé invisible pour le joueur, et c'est ce que les tests rejouent.
4. **Le robot fait partie de la simulation.** Le camp tenu par un robot est un champ de l'état (`controle[camp]` : humain ou niveau du robot) ; à chaque tick concerné, la simulation calcule elle-même les ordres du robot avec son propre hasard. Aucun ordre de robot ne passe sur le réseau. Passer un camp au robot (ou le rendre à un humain) est un ordre de contrôle horodaté par le cadenceur : tout le monde bascule au même tick.
5. **Rien ne change pour le tour par tour** : nouveaux fichiers, nouvelles adresses (`/tr/…`), nouvelles classes de Durable Objects ; `moteur.js`, `partie.js`, `accueil.js` et leur `PROTOCOLE` ne bougent pas (section 13).

## 3. Architecture

```text
 Téléphone A                                        Cloudflare (Worker fmg-multijoueur, déjà déployé)
 ┌────────────────────────────────────────┐
 │ Lanceur /play                          │  WebSocket    ┌──────────────────────────────────────┐
 │  temps-reel/lanceur.js ────────────────┼─────────────▶ │ /tr/ws    → « Rencontre » (1 par jeu)│
 │   - WebSocket rencontre et duel        │  (hiberne)    │            recherche, compteur,      │
 │   - RTCPeerConnection + DataChannel ◀──┼──┐            │            appariement               │
 │        ▲ postMessage « jel-tr »        │  │            │ /tr/duel  → « Duel » (1 par partie)  │
 │        ▼                               │  │ pair-à-    │            signalisation WebRTC,     │
 │ ┌────────────────────────────────────┐ │  │ pair       │            relais + cadenceur,       │
 │ │ Jeu (cadre isolé, aucun réseau)    │ │  │ (STUN      │            journal, instantanés      │
 │ │  jel-tr  : moteur temps réel       │ │  │ public)    │ « Budget » (1 seul) : consommation   │
 │ │  jel-sim : simulation + robot      │ │  │            │            du jour, seuil de 80 %    │
 │ │  rendu requestAnimationFrame       │ │  │            └──────────────────────────────────────┘
 │ └────────────────────────────────────┘ │  │
 └────────────────────────────────────────┘  │
 Téléphone B (même chose) ◀──────────────────┘
```

- **Le jeu reste sans réseau.** Comme pour le tour par tour, le lanceur fait tout le réseau : WebSocket, et maintenant `RTCPeerConnection` (le cadre isolé ne doit pas ouvrir de connexion lui-même). Le jeu et le lanceur se parlent par `postMessage` (`type: 'jel-tr'`) ; ce passage coûte une fraction de milliseconde.
- **Même Worker, nouvelles classes** : `Rencontre`, `Duel` et `Budget` s'ajoutent dans `multijoueur/wrangler.toml` (migration `v3`, `new_sqlite_classes`). Un seul domaine, un seul déploiement. Revers : un déploiement coupe aussi les parties temps réel relayées (elles continuent alors contre le robot, section 7).
- **STUN public** : `stun:stun.cloudflare.com:3478` (gratuit), puis `stun:stun.l.google.com:19302` en secours. Pas de TURN (décision du propriétaire, section 11).

### Fichiers

| Fichier | Rôle |
| --- | --- |
| `public/temps-reel/moteur.js` (`jel-tr`, `window.JEL_TR`) | moteur commun : entiers (`racineEntiere`, `div`, sinus entier sur 64 directions), hasard gardé dans l'état (`tirer`, `aleaDe`), hachage (`hacher`), contrôle « état entier » (`premierFlottant`), `Simulation` (tick, journal, instantanés, hachages), `Cadenceur` (l'horloge), `Partie` côté jeu (recherche, partie contre le robot, en ligne, reprise, bascule). Recopié dans le jeu par `scripts/i18n-jeu.mjs` (bloc `jel-tr`, après `jel-sauvegarde`), importé par le lanceur, le Worker et les tests. |
| `public/temps-reel/lanceur.js` | côté lanceur (`play.js`) : WebSocket de recherche et de duel, WebRTC, pair horloge, bascule vers le relais, secours, journal des connexions (console « [temps réel] »). |
| `games/<id>/index.html`, bloc `jel-sim` (`window.JEL_SIM`) | la simulation du jeu et son robot (fonctions pures, section 5), recopiée dans le Worker. |
| `multijoueur/src/temps-reel/routes.js` | adresses `/tr/ws`, `/tr/duel`, `/tr/attente`, `/tr/etat` (contrôles du site, du jeu, de l'empreinte, du protocole). |
| `multijoueur/src/temps-reel/rencontre.js`, `duel.js`, `budget.js` | les trois nouveaux Durable Objects (migration `v3` de `wrangler.toml`). |
| `multijoueur/src/temps-reel/moteur-tr.js` | importe le moteur commun pour le Worker. |
| `multijoueur/src/jeux.js` | GÉNÉRÉ par `scripts/multijoueur.mjs` : en plus des règles du tour par tour (`JEUX`), les simulations des jeux temps réel et leur empreinte (`JEUX_TR`) ; ignoré par git. |
| `scripts/tester-temps-reel.mjs` | les tests obligatoires (section 10). |
| `docs/couts-temps-reel.md` | coûts mesurés et estimés. |

Fiche du jeu (`game.json`) : `"temps_reel": true`, **sans** `"multijoueur"` ni `"places"`, pour que les outils du tour par tour (`jel-regles`, `data-multi`, Worker, idées) l'ignorent. C'est `scripts/build-catalog.mjs` qui écrit dans `catalog.json` `"multijoueur": true, "temps_reel": true, "places": 2` : étiquette « Multi », rubrique « Multijoueur », données structurées `MultiPlayer`. `validate-games.mjs` vérifie le moteur `jel-tr` à jour, le bloc `jel-sim` avant le code du jeu, `JEL_TR.creer`, les boutons `data-tr="jouer"` (« Jouer en ligne ») et `data-tr="robot"` (« Jouer contre un robot maintenant », `partie.jouerRobot()`), et l'absence de code réseau. Pas de classement par jeu pour l'instant (`public/classement.js` écarte les jeux temps réel).

## 4. Parcours du joueur

```text
Écran titre ── « Jouer » ─────────────────────────────▶ parcours solo (20 niveaux contre le robot, sauvegarde)
           └── « Jouer en ligne » ──┬─ hors connexion, site de test, serveur absent ──▶ partie contre le robot (tout de suite)
                                    └─ recherche (15 s au plus, RECHERCHE_MS)
                                         │  « 2 joueurs cherchent »  ·  compte à rebours  ·  [Jouer contre un robot maintenant]
                                         ├─ adversaire trouvé ──▶ connexion pair-à-pair (5 s au plus) ──▶ partie en ligne
                                         │                          └─ échec ──▶ partie relayée par le Durable Object
                                         │                                       (refusée au-delà de 80 % du budget :
                                         │                                        message clair, partie contre le robot)
                                         └─ personne au bout de 15 s ──▶ partie contre le robot (aucune connexion ensuite)
Fin de partie contre le robot ── une seule lecture GET /tr/attente ──▶ « Un joueur est disponible, l'affronter ? »
```

- **Recherche** : le lanceur ouvre un WebSocket vers la « Rencontre » du jeu. Le compte à rebours tourne sur l'appareil ; la Rencontre envoie le nombre de joueurs en recherche **seulement quand il change** (message sortant, non facturé). À la fin des 15 s, ou au clic sur « Jouer contre un robot maintenant », le lanceur ferme la connexion et la partie contre le robot démarre aussitôt. Délai total : 15 s + moins d'une seconde.
- **Aucun humain n'arrive en cours de partie contre le robot** : la connexion est fermée pendant toute la partie (aucune requête, vérifié par le test 2).
- **Fin de partie contre le robot** : une seule requête `GET /tr/attente?jeu=<id>` (`{ "enRecherche": n }`). Si `n > 0` : « Un joueur est disponible, l'affronter ? » ; oui → recherche normale (l'appariement est alors presque immédiat). Hors connexion : rien n'est proposé.
- **Partie contre le robot, choix du niveau** : facile, moyen, difficile, proposé avant la recherche (et repris si personne n'est trouvé). Le parcours solo de 20 niveaux (règle du site) monte la force et varie les cartes.
- Partie en ligne : durée maximale `DUREE_MAX_MS` (20 min ; le jeu est pensé pour 8 à 12 min) ; au bout, victoire aux points.

## 5. Simulation déterministe (commune à tous les modes)

### Contrat de la simulation (`jel-sim`)

```js
window.JEL_SIM = {
  camps: 2,
  periodeBot: 5,                                      // un robot réfléchit tous les 5 ticks (0,5 s)
  reglages: { tickMs: 100, delaiEntree: 2 },          // tick fixe et délai d'entrée N (paramétrables)
  depart(graine, config) { … return etat; },          // état de départ (config : carte du niveau, ou { ligne: 1 } en ligne)
  valide(etat, camp, ordre) { … return true; },       // ordre [type, a, b, c] permis ? (sinon ignoré, sans erreur)
  ordre(etat, camp, ordre) { … },                     // applique un ordre validé
  pas(etat, alea) { … },                              // avance d'un tick
  bot(etat, camp, niveau, alea) { … return [ordres]; },// robot (niveau 1, 2, 3) : appelé par le moteur dans le tick
  fin(etat) { … return null; },                       // null, ou { gagnant, scores, raison }
};
```

Le moteur, pas le jeu, fait la boucle (`Simulation.avancer`). Chaque tick, dans cet ordre fixe : ordres de contrôle (le camp « système » change `etat.ctl`), ordres des humains triés par camp puis numéro de séquence (ignorés si le camp est tenu par un robot ou si `valide` les refuse), robots dans l'ordre des camps, puis `pas`. Le moteur tient `etat.k` (tick) et `etat.ctl` (0 = humain, 1 à 3 = robot), hache l'état tous les 50 ticks, garde le journal et deux instantanés (un tous les 300 ticks). Le jeu ne fait que dessiner.

### Règles strictes (vérifiées par le robot de contrôle)

- **Interdits dans `jel-sim`** : `Math.random`, `Date`, `performance`, `setTimeout`, `requestAnimationFrame`, `Math.sin`, `cos`, `tan`, `atan2`, `exp`, `log`, `pow`, `hypot` (leurs résultats varient d'un moteur JavaScript à l'autre), accès à la page, au stockage, au réseau, `eval`. Le hasard passe uniquement par `alea()` (`mulberry32`, déjà utilisé par `jel-multi`), dont la graine est fixée au début de la partie et avancée seulement dans `tick`.
- **État entièrement entier** : positions en virgule fixe (1/256 de case), vitesses, compteurs, tout en entiers 32 bits (`| 0`, `Math.imul`, division suivie de `Math.trunc`, racine carrée entière `racineEntiere()` du moteur, comparaisons de distances au carré). Contrôle automatique : après chaque tick des tests, **chaque nombre de l'état doit vérifier `Number.isInteger`** ; un flottant égaré est trouvé au tick près.
- **Ordre garanti** : l'état ne contient que des tableaux et des objets à clés fixes ; on parcourt les tableaux par index, jamais `for…in` ni `Object.keys` sur des données. Entités numérotées par un compteur croissant de l'état.
- **Ordre de traitement des ordres** : par tick, puis par camp, puis par numéro de séquence (le cadenceur fournit la liste déjà triée ; le moteur la retrie par sécurité). Les robots jouent après les humains, dans l'ordre des camps.
- **Hachage** : FNV-1a 32 bits (deux passes, 64 bits en tout) sur une écriture canonique de l'état, calculé tous les 50 ticks (`HASH_TOUS`).
- **Rendu séparé** : le jeu dessine en `requestAnimationFrame` en interpolant entre l'état du tick précédent et celui du tick courant (`alpha = temps écoulé / tickMs`) ; les flottants sont permis dans le rendu, jamais dans l'état.
- **Retour visuel immédiat** : sélection, marqueur de destination, fantôme de bâtiment s'affichent au toucher, avant que l'ordre soit appliqué (N ticks plus tard, plus le trajet réseau).

### Ordres

Le joueur envoie `[type, a, b, …]` (`ORDRE_MAX` = 200 entiers au plus, `type ≥ 1`, ex. `[1, 3, 7, 50]` : envoyer la moitié des vaisseaux de la planète 3 vers la 7 ; `[2, 4, 1]` : construire une usine sur la 4) avec son numéro de séquence ; le cadenceur en fait `[camp, seq, type, a, b, c]`. Le type 0 est réservé aux ordres de contrôle du camp système (`[camps, n, 0, camp, niveau]` : camp passé au robot `niveau`, ou rendu à l'humain avec 0). Taille d'un message : quelques dizaines d'octets (un ordre de Nova Dominion porte la liste des unités choisies : quelques centaines d'octets au plus, 2 500 caractères permis par le lanceur et le Duel).

### Jeu existant converti : nombres à virgule garantis (Nova Dominion, 12 novembre 2026)

Demande du propriétaire : appliquer le temps réel à **Nova Dominion**, jeu de stratégie de 7 700 lignes écrit en nombres à virgule (positions, angles, A*, IA). Le réécrire en entiers revenait à réécrire le jeu ; il garde donc ses nombres à virgule, avec une règle qui donne le même résultat sur tous les appareils :

- **Seulement + − × ÷** sur les nombres à virgule : la norme IEEE 754, imposée par JavaScript, donne exactement le même résultat partout (Android, iPhone, serveur). Ce qui n'est qu'« approché » par la norme (`Math.sin`, `cos`, `atan2`, `sqrt`, `hypot`, `pow`, `**`) est remplacé par **`JEL_TR.flottant`** (`sin`, `cos`, `atan2`, `sqrt`, `hypot`, `carre`) : séries et pas de Newton écrits avec les quatre opérations (précision 1e-15). `Float32Array` (tas de l'A*, bruit de la carte) est permis : l'arrondi en 32 bits est exact lui aussi. Le robot de contrôle refuse toujours `Math.sin`… et `**` dans `jel-sim`.
- **Contrat étendu** (facultatif, pour un état qui n'est pas un simple objet JSON : grilles typées, index, références) : `flottants: true`, `exporter(etat)` (instantané JSON : grilles compressées en suites « valeur, longueur », projectiles avec la clé de leur arme), `importer(donnees)` (état rebâti : carte régénérée depuis la graine, gardée en cache), `empreinte(etat)` (ce qui est haché : toutes les entités, joueurs, projectiles, file des chemins). Le hachage du moteur prend les 64 bits exacts des nombres à virgule (−0 et 0 confondus, champs `undefined` ignorés). `Simulation` ne garde plus d'« état précédent » pour ces jeux : le jeu interpole lui-même (positions `px`, `py`).
- **Un tick du moteur (100 ms) = deux pas de la simulation du jeu** (50 ms) ; `bot()` ne renvoie rien : l'IA du jeu (facile, normal, difficile = niveaux 1, 2, 3) joue dans le pas, d'après `etat.ctl`.
- **Partie en ligne** : carte de 64 cases (thème tiré de la graine), 600 cristaux, QG et 5 drones chacun, **15 minutes au plus** ; un camp qui n'a plus rien perd ; au temps, le plus gros score gagne (coût de l'armée et des bâtiments debout, plus les cristaux récoltés).
- **Instantanés** : 50 à 110 Ko (300 à 600 entités) au lieu de 2 Ko. Limites relevées : 1 Mo reçu par le lanceur, 900 000 caractères envoyés au Duel ; sur le lien direct, un message de plus de 16 000 caractères part en morceaux recollés à l'arrivée (Safari n'accepte que 64 Ko par message).
- **Mesures** (Node, 12 novembre 2026) : 0,28 ms de calcul par tick du moteur ; robot difficile contre facile 100 %, moyen contre facile 100 %, difficile contre moyen 90 % ; deux robots moyens : 12 victoires sur 20 pour le camp 0 ; parties entre robots de 6 à 12 minutes.
- `sim.essais` (robot de contrôle seulement) : moins de parties entre robots (`parties`, `equite`), ordres d'un « humain » d'essai (`ordres`, lecture seule de l'état), `variete`.

## 6. Le cadenceur et le réseau

### Le cadenceur (même code dans les trois modes)

À chaque tick `k` (minuterie de `tickMs`, recalée sur l'horloge réelle pour ne pas dériver) :
1. un ordre reçu pendant le tick `k` reçoit le tick d'application `k + N` et attend ;
2. au tick `k`, il diffuse le paquet `{ t: 'k', k, o: [[camp, seq, type, a, b, c], …] }` des ordres arrivés à échéance (liste vide s'il n'y a rien) ;
3. un numéro de séquence déjà vu (ordre en double ou rejoué) est ignoré.

Les clients jouent le tick `k` dès qu'ils ont reçu le paquet `k` (avec une petite réserve d'un ou deux paquets pour lisser les à-coups du réseau). L'horloge ne ralentit jamais pour attendre un joueur lent : c'est le cadenceur qui décide, comme demandé (« si un joueur n'a rien envoyé, le tick part avec une liste vide »).

### Mode pair-à-pair (tentative 1)

1. La Rencontre apparie deux joueurs, tire la graine (`crypto.getRandomValues`), crée le « Duel » (nom aléatoire, deux jetons à usage unique) et envoie à chacun `{ t: 'trouve', duel, jeton, camp, graine, config }`.
2. Chaque lanceur ouvre un WebSocket vers le Duel (hibernation). Le camp 0 crée l'offre WebRTC ; offres et candidats ICE transitent par le Duel (une dizaine de messages en tout).
3. DataChannel ouvert des deux côtés (fiable et ordonné) → `{ t: 'p2p' }` au Duel, qui n'a plus rien à faire et **hiberne** (les WebSocket restent ouverts, `ping` automatique gratuit, pour la reprise et la bascule).
4. **Le camp 0 est le pair horloge** : il fait tourner le cadenceur, l'autre joueur lui envoie seulement ses ordres. Les deux appliquent les mêmes ordres au même tick.
5. Les hachages des 50 ticks sont comparés directement entre les pairs.

Écart avec le lockstep « symétrique » classique : là, chaque pair devrait envoyer un message à chaque tick, même vide, pour que l'autre sache qu'il peut avancer. Avec un pair horloge, seul l'horloge envoie un paquet par tick, et ces messages ne passent pas par Cloudflare (gratuits). L'autre joueur n'envoie qu'en cas d'ordre, comme demandé. Le pair horloge a un trajet réseau en moins pour ses propres ordres ; avec un délai d'entrée de 2 ou 3 ticks, l'écart ressenti est faible, et il est le même qu'en mode relayé pour les deux joueurs.

### Mode relayé (bascule)

- Pas de DataChannel au bout de 5 s (`DELAI_P2P_MS`) → le Duel envoie `{ t: 'mode', mode: 'relais' }` aux deux. Il demande d'abord une place au Budget (section 9) ; refus → `{ t: 'refus', raison: 'budget' }` et le joueur voit « Le serveur est très demandé aujourd'hui : tu joues contre un robot ».
- **La boucle de ticks du Durable Object démarre seulement quand les deux joueurs ont envoyé `{ t: 'pret' }`**, et s'arrête à la fin de la partie (ou après `DUREE_MAX_MS`). C'est la seule minuterie active de tout le Worker, et seulement pendant une partie relayée.
- Le Duel fait tourner **la simulation elle-même** (le bloc `jel-sim` recopié, comme `jel-regles` aujourd'hui). Pourquoi : il devient l'arbitre en cas d'écart de hachage (à deux joueurs, sans arbitre, on ne sait pas qui a raison), il fournit l'instantané de reprise sans le demander à un client, et il peut passer un camp au robot. Coût : du calcul (non facturé pour un Durable Object, qui paie la durée, déjà due à cause de la minuterie) ; une simulation de stratégie de cette taille prend de l'ordre de 0,1 à 0,5 ms par tick (à mesurer).
- Clients → serveur : seulement des ordres `{ t: 'o', seq, o }` et un hachage tous les 50 ticks. Serveur → clients : un paquet par tick (non facturé).

### Bascule en cours de partie

- **Le pair-à-pair coupe** (DataChannel fermé, ou plus aucun paquet du pair horloge depuis 3 s) : chaque lanceur envoie `{ t: 'secours' }` au Duel. Si le Budget le permet, le Duel passe en relais, demande l'état aux appareils (`demande-snap`), repart du premier instantané reçu et l'envoie aux deux (`snap`), puis cadence lui-même. Le joueur voit au plus un court arrêt. Le Duel n'a pas repris la partie en 6 s, ou la refuse : chacun continue seul contre le robot (`coupe`), au même tick.
- **Le pair horloge disparaît** : même chemin (secours). Le Duel repart de l'instantané de l'autre joueur et le camp absent passe au robot au bout de 10 s.
- **Le pair non horloge se tait** (aucun ordre ni signe de vie depuis 10 s) : le pair horloge passe son camp au robot ; au premier message, le joueur reprend la main.
- **Fin de partie** : le lanceur garde la connexion 3 s, pour que l'autre reçoive les derniers paquets, sans déclencher de secours.

### Messages (protocole temps réel 1)

| Sens | Message | Rôle |
| --- | --- | --- |
| client → Rencontre | connexion `/tr/ws?jeu=&sim=<empreinte de jel-sim>&proto=` (ouvrir = chercher), `annuler` | recherche |
| Rencontre → client | `attente { n }`, `trouve { duel, jeton, camp, graine, config }`, `refus { raison }` | compteur, appariement |
| client ↔ Duel | connexion `/tr/duel?nom=&jeton=`, `sdp`, `ice`, `p2p`, `relais`, `pret` | signalisation, choix du mode |
| Duel → client | `bienvenue`, `mode { mode, secours }`, `refus { raison }` (`budget`, `adversaire`, `secours`), `k { k, o }` (relais), `snap { snap }`, `demande-snap`, `fin { resultat }` | relais, reprise, secours |
| client → Duel | `o { seq, o }`, `h { k, h }`, `reprise { depuis }`, `secours { k }`, `snap { snap }`, `fin` | ordres, contrôle, reconnexion, secours |
| pair ↔ pair | `k` (horloge → pair), `o`, `h`, `vie`, `pret`, `reprise` (pair → horloge), `snap`, `journal { paquets }` (horloge → pair) | sur le DataChannel |
| jeu → lanceur | `jel-tr`, `op` : `chercher`, `pret`, `ordre { seq, o }`, `hash { k, h }`, `snap`, `reprise { depuis }`, `fin`, `quitter`, `attente` | passage dans le cadre isolé |
| lanceur → jeu | `jel-tr` : `etat` (`attente`, `trouve`, `mode`, `solo`, `coupe`), `paquet`, `snap`, `demande: 'snap'` | |

Limites (Duel et Rencontre) : 2 500 caractères par message de joueur (un instantané envoyé par un appareil : 900 000 caractères ; lanceur : 1 Mo reçu au plus), 320 messages par 10 s (150 avant le 23 décembre 2026, section 31), au-delà la connexion est fermée ; ordres invalides ignorés par `valide`. Le protocole a son propre numéro (`PROTOCOLE_TR`), indépendant du `PROTOCOLE` du tour par tour.

## 7. Désynchronisation, déconnexion, reprise

- **Contrôle** : hachage tous les 50 ticks. En relayé, chaque client envoie le sien au Duel, qui le compare au sien. En pair-à-pair, l'autre joueur l'envoie au pair horloge.
- **Écart** : journal détaillé (tick, deux hachages, 50 derniers ordres, résumé de l'état) dans la console du lanceur et dans les journaux du Worker (`observability` déjà activé), puis **resynchronisation par instantané** : la référence (Duel en relayé, pair horloge en pair-à-pair) envoie `snap` ; le client remplace son état et rejoue les ordres suivants.
- **Journal et instantanés** : chaque horloge garde en mémoire le journal des ordres de la partie et un instantané tous les 300 ticks (30 s ; `INSTANTANE_TOUS`), les deux derniers seulement. Rien n'est écrit dans le stockage à chaque tick (le Duel relayé est éveillé de toute façon) ; une ligne au début et une à la fin de partie.
- **Reconnexion** : `reprise { depuis }` → dernier instantané + ordres suivants, rejoués en accéléré jusqu'au tick courant (50 ticks par image au plus, pour ne jamais geler l'affichage).
- **Joueur absent** : au-delà de `ABSENCE_MAX_MS` (10 s, paramétrable) sans nouvelles, l'horloge émet l'ordre de contrôle « camp → robot » (niveau moyen). À son retour, le joueur reprend la main par un nouvel ordre de contrôle. Le lanceur ferme aujourd'hui la connexion après 60 s de page cachée (`CACHE_MAX_MS`) : pour le temps réel, on garde la connexion et c'est l'horloge qui décide.
- **Onglet en arrière-plan, téléphone en veille** : le cadre isolé est ralenti par le navigateur (minuteries à 1 par seconde, plus rien en veille). Au retour, le moteur rattrape les ticks en retard en accéléré (même règle de 50 ticks par image) ; la connexion perdue entre-temps passe par la reprise. Contre le robot, la page cachée **met la partie en pause** (comme le solo existant).
- **Déploiement du Worker ou Duel perdu** : les clients ne reçoivent plus de paquets ; au bout de `ABSENCE_MAX_MS`, chacun continue seul contre le robot depuis son dernier tick (comme le tour par tour aujourd'hui).
- **Coupures du réseau (écran en veille, passage du wifi à la 4G)** — revu le 12 novembre 2026 après l'essai du propriétaire sur téléphone (la connexion ne revenait pas) :
  - *Connexion morte détectée* : battement vers le Duel toutes les 4 s (réponse automatique, gratuite) ; en relais, plus aucun paquet depuis 3 s ; en pair-à-pair, plus rien de l'autre appareil depuis 3 s, puis battement immédiat vers le serveur pour savoir si le problème vient de soi ou de l'adversaire.
  - *Reconnexion* : tout de suite quand le réseau revient (événement `online`) ou quand l'écran se rallume (`visibilitychange`), sinon essais à 0,3 s, 1 s, 2 s puis toutes les 3 s, pendant 3 minutes. À la reconnexion, le Duel dit son mode (`bienvenue`) : relais → `reprise` (instantané) ; lien direct mort → `secours`. Un pair horloge qui a manqué le passage au relais pendant sa coupure le voit aux paquets du serveur et l'adopte.
  - *Bandeau dans le jeu* (événement `reseau` du moteur, `qui` : `moi` ou `adversaire`) : « Connexion perdue… on essaie de te reconnecter » ou « Ton adversaire a un problème de réseau… », tant que dure le problème. Le Duel prévient l'autre joueur (`{ t: 'reseau', camp, ok }`) après 7 s sans nouvelles ou dès la fermeture de sa connexion ; le pair horloge le fait lui-même en pair-à-pair.
  - *Partie figée trop longtemps* : au bout de 8 s, la partie continue contre le robot sur l'appareil (`coupe` avec `retour`) ; dès la reconnexion, l'instantané de la vraie partie arrive et le joueur y revient (`revenirEnLigne`, « Reconnecté »). Un appareil qui a joué seul n'envoie jamais son état au serveur (il n'est plus celui de la vraie partie). Au bout de 3 minutes sans réseau, il reste contre le robot (« Impossible de te reconnecter »).
  - *De l'autre côté* : le camp absent passe au robot au bout de 10 s et revient au joueur dès son premier message.
  - *Contrôle* : `tester-temps-reel.mjs --navigateur`, test 6 (réseau rendu muet sans fermer les connexions, comme un vrai changement de réseau : coupures de 9 et 16 s en relais, de 6 s pour chacun des deux pairs), sur une vraie partie à deux pages ; captures `captures/temps-reel/bandeau-*.png`.

## 8. Les robots

- Trois niveaux, `facile`, `moyen`, `difficile`, réglés par des paramètres (temps de réaction en ticks, nombre d'ordres par minute, part d'erreurs, qualité du choix des cibles) et par des **profils de stratégie** tirés au début de la partie avec `alea` : expansion rapide, défense puis contre-attaque, harcèlement. Un même niveau ne joue donc pas deux fois de la même façon.
- Le robot ne voit que ce qu'un joueur voit et ne réagit qu'avec retard : il doit être battable par un enfant attentif au niveau facile, et tenir tête à un adulte au niveau difficile.
- Un seul robot, trois usages : partie contre le robot, camp d'un joueur parti (ordre de contrôle), tests automatiques (partie robot contre robot rejouée).
- Le robot est appelé dans `tick` tous les `k` ticks (ex. tous les 5 ticks), pour limiter le calcul sur les petits téléphones.
- Contrôles automatiques : robot difficile gagne au moins 80 % contre facile, moyen au moins 65 % contre facile, difficile au moins la moitié du temps contre moyen ; équité des deux camps (35 à 65 % entre robots égaux) ; deux parties de graines différentes ne donnent pas la même suite d'ordres. Mesuré sur la carte en ligne (12 novembre 2026, 80 parties par paire) : difficile contre facile 89 %, moyen contre facile 94 %, difficile contre moyen 57 %, camp 0 contre camp 1 entre deux robots moyens 57 % (100 parties). Sur les petites cartes du début du parcours solo, le difficile est plus fragile : le parcours compense par les vaisseaux de départ.

## 9. Coûts et garde-fous

Grille officielle de Cloudflare, relue le 12 novembre 2026 : [Durable Objects Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) (mise à jour du 18 octobre 2026), [Limits](https://developers.cloudflare.com/durable-objects/platform/limits/) (7 novembre 2026), [Workers Pricing](https://developers.cloudflare.com/workers/platform/pricing/) (2 octobre 2026), [WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) (30 octobre 2026), [TURN](https://developers.cloudflare.com/realtime/turn/) (25 septembre 2026).

| Ressource | Gratuit | Payant (5 $ par mois, minimum du compte) |
| --- | --- | --- |
| Requêtes Durable Objects (HTTP, connexions WebSocket, alarmes) | 100 000 par jour | 1 million par mois, puis 0,15 $ le million |
| Message WebSocket reçu | 1/20 de requête ; envoyés et `ping` automatiques gratuits | idem |
| Durée (128 Mo facturés par objet éveillé, quelle que soit la mémoire utilisée) | 13 000 Go-s par jour | 400 000 Go-s par mois, puis 12,50 $ le million de Go-s (arrondi au million supérieur) |
| Lignes écrites (SQLite) | 100 000 par jour | 50 millions par mois, puis 1 $ le million |
| Requêtes Workers (le site, ses fonctions et le Worker multijoueur partagent ce quota) | 100 000 par jour | 10 millions par mois, puis 0,30 $ le million |
| TURN Cloudflare | — | 0,05 $ par Go sortant (pas de franchise indiquée) |

Ce que dit la documentation et qui commande le cadrage : **`setTimeout` et `setInterval` empêchent l'hibernation** ; un objet qui ne peut pas hiberner paie sa durée. Une partie relayée paie donc toute sa durée. Une partie en pair-à-pair ne paie presque rien.

### Estimations (à remplacer par des mesures dans `docs/couts-temps-reel.md`)

| Partie de 15 min | Durée facturée | Requêtes | Lignes écrites |
| --- | --- | --- | --- |
| Contre le robot | 0 | 0 (une lecture `/tr/attente` à la fin : 2) | 0 |
| Recherche de 15 s sans adversaire | ≈ 2 Go-s (objet éveillé pendant la recherche) | ≈ 3 | 0 |
| Pair-à-pair | ≈ 3 Go-s (recherche et signalisation) | ≈ 8 | ≈ 3 |
| Relayée | 900 s × 0,125 Go = **≈ 112,5 Go-s** | ≈ 50 (≈ 1 000 messages reçus ÷ 20) | ≈ 3 |

Ordres de grandeur (estimés) :
- **Gratuit** : 13 000 ÷ 112,5 ≈ 115 parties relayées de 15 min par jour **si rien d'autre ne consommait de durée** ; au seuil de 80 %, ≈ 90. Les parties en pair-à-pair et contre le robot ne sont pratiquement pas limitées (des milliers par jour).
- **Payant** : 400 000 Go-s inclus ≈ 3 500 parties relayées de 15 min par mois ; ensuite ≈ 0,0014 $ par partie relayée (1 000 parties relayées par jour ≈ 40 $ par mois en plus des 5 $).
- Inconnue à lever avant de régler le budget : **la durée déjà consommée chaque jour par « Partie » et surtout « Presence »** (reçoit des requêtes HTTP de tous les joueurs qui ont un ami ; s'il ne s'endort jamais, il pourrait consommer à lui seul l'essentiel des 13 000 Go-s). À relever dans le tableau de bord Cloudflare (Workers → fmg-multijoueur → Durable Objects → Duration) par le propriétaire, ou par l'API d'analyse avec un jeton en lecture (décision du propriétaire).

### Garde-fous

- Rencontre et signalisation en **WebSocket Hibernation**, sans minuterie ; alarme seulement pour fermer une recherche ou un Duel abandonnés (`INACTIF_MS`, 2 min) et pour la durée maximale d'une partie.
- Boucle de ticks du Duel : démarre quand les deux joueurs sont prêts, s'arrête à la fin de partie, à `DUREE_MAX_MS`, ou quand plus aucun joueur n'est connecté depuis `ABSENCE_MAX_MS`.
- Les clients n'envoient un message au serveur **que s'il y a un ordre** (plus un hachage tous les 50 ticks, soit 5 s).
- **Budget** (Durable Object unique, deux lignes écrites par partie relayée) : chaque Duel réserve `DUREE_MAX_MS × 0,125 Go` au démarrage du relais et rend le reste à la fin. Remise à zéro à 00:00 UTC. Seuil : 80 % de `BUDGET_RELAIS_GOS` (part des 13 000 Go-s réservée au temps réel, réglée d'après la consommation relevée ci-dessus). Au-delà : plus de nouvelle partie relayée, les parties en cours ne sont jamais coupées, le pair-à-pair reste permis. C'est **notre propre comptage, une estimation prudente** : Cloudflare ne donne pas la consommation en direct au Worker.
- Le tour par tour garde ses propres limites (`MAX_JOUEURS`). Une limite gratuite dépassée ne coûte rien : les appels échouent jusqu'à minuit UTC et les jeux passent aux robots locaux.

## 10. Tests obligatoires (`scripts/tester-temps-reel.mjs`)

| N° | Test | Comment |
| --- | --- | --- |
| 1 | Déterminisme | Node, sans réseau : une partie robot contre robot de 6 000 ticks, journal enregistré, rejouée deux fois (et une troisième en sautant par un instantané) → hachages identiques à chaque contrôle et à la fin ; état entièrement entier à chaque tick ; mots interdits absents de `jel-sim`. |
| 2 | Joueur seul | Playwright (Edge, `CHROMIUM_PATH`) : faux serveur sans autre joueur → partie contre le robot en moins de 16 s ; puis réseau coupé → partie contre le robot tout de suite ; **aucune requête pendant la partie** (journal des requêtes du navigateur). |
| 3 | Pair-à-pair | Deux pages du navigateur sur la machine, serveur `wrangler dev` : DataChannel ouvert, partie jouée ; puis pair-à-pair forcé en échec (aucun serveur ICE, candidats bloqués par un crochet de test) → relais au bout de 5 s, partie identique pour le joueur. |
| 4 | Deux clients, 2 000 ticks | Deux clients Node (WebSocket intégré à Node 22) contre `wrangler dev`, par un mandataire qui ajoute 0, 150 et 400 ms de latence, de la gigue et des pertes simulées (le WebSocket est sur TCP : une perte devient un retard ou une coupure, le mandataire fait les deux) → aucun écart de hachage sur 2 000 ticks. |
| 5 | Déconnexion | Coupure d'un client : son camp passe au robot au bout de `ABSENCE_MAX_MS`, la partie continue ; reconnexion : instantané + journal, le joueur reprend la main, hachages identiques. Même chose quand le pair horloge disparaît. |
| — | Non-régression | `tester-multijoueur.mjs` (et `--navigateur`) inchangé et vert ; robot des jeux, traductions, sauvegarde, référencement. |

`wrangler dev` n'est pas installé dans le dépôt : il sera lancé par `npx wrangler@<version fixée>` (téléchargé une fois), sans rien déployer.

## 11. Risques et points à décider

1. **Adresse IP visible par l'autre joueur — accepté par le propriétaire le 12 novembre 2026** (paragraphe à ajouter aux politiques de confidentialité et de cookies, fr et en, à l'étape 7). Le pair-à-pair WebRTC échange les adresses publiques des deux appareils (c'est son principe ; les adresses locales sont masquées par le navigateur). Sur un site pour enfants qui annonce n'enregistrer aucune adresse IP, c'est un changement à écrire dans la politique de confidentialité, et à accepter ou non. Alternatives : relayé seulement (plus cher, section 9), ou TURN Cloudflare imposé (`iceTransportPolicy: 'relay'`, adresse cachée, ≈ 0,05 $ par Go : une partie de 15 min fait de l'ordre de quelques Mo, soit une fraction de centime, mais il faut le plan payant ou un moyen de paiement).
2. **Taux de réussite du pair-à-pair sans TURN.** Entre un wifi et un réseau 4G (souvent derrière un NAT d'opérateur strict), le STUN seul échoue souvent. Les chiffres publics habituels tournent autour de 80 % de réussite tous réseaux confondus, moins sur mobile. Le relais servira donc souvent, et c'est lui qui coûte. Le taux réel sera journalisé (pair-à-pair réussi, échoué, relayé ; compteurs du jour dans le Budget, lisibles par `/etat`).
3. **Pièges du déterminisme** : fonctions mathématiques non garanties, flottants cachés (une division sans `Math.trunc`), tri avec un comparateur incomplet. Parades : liste de mots interdits, contrôle « état entier » à chaque tick, hachage, tests de rejeu.
4. **Navigateurs mobiles** : minuteries ralenties en arrière-plan, WebSocket coupé en veille, iPhone qui suspend la page. Parades : rattrapage accéléré, reprise par instantané, robot à la place de l'absent.
5. **Trou existant à vérifier (hors périmètre, à signaler)** : `connect-src 'none'` n'empêche pas un jeu d'ouvrir lui-même une connexion WebRTC dans son cadre isolé. À vérifier dans Chrome, Edge, Firefox et Safari, puis à fermer si possible (directive `webrtc 'block'` de CSP, si elle est prise en charge).
6. **Triche** : en lockstep, chaque appareil connaît tout l'état (on peut lire le jeu de l'adversaire). Acceptable pour un mini-jeu familial ; les ordres impossibles sont ignorés par `valide`.
7. **Test sur deux vrais téléphones** : il faut le Worker en ligne, donc une fusion sur `main` (`multijoueur.yml`). Décision du propriétaire : le jeu est publié dans le catalogue dès la fusion. Tant que l'essai sur deux téléphones n'est pas fait, une panne du mode en ligne reste sans gravité : la partie contre le robot (le cas normal) marche sans serveur.
8. **Quota des requêtes Workers partagé** avec le site (votes, sessions, profil) : la recherche et la signalisation y ajoutent quelques requêtes par partie, négligeables.

## 12. Plan par étapes

**État au 12 novembre 2026** (le propriétaire a demandé d'enchaîner les étapes sans s'arrêter) : étapes 1 à 7 faites, tests 1 à 5 verts (`node scripts/tester-temps-reel.mjs petites-planetes --tout`). Reste, après la fusion : l'essai du propriétaire sur deux téléphones (wifi et 4G, 10 min, pair-à-pair et relais) et la mesure d'une vraie partie de 15 min en ligne (`docs/couts-temps-reel.md`, section 5).

1. **Moteur et simulation, hors réseau** : `public/temps-reel/moteur.js` (entiers, hasard, hachage, cadenceur local, boucle, rattrapage, journal, instantanés), simulation et robot du prototype, jeu jouable contre le robot (3 niveaux, parcours solo de 20 niveaux, tactile portrait et paysage, 5 langues, sauvegarde). Test 1.
2. **Parcours de recherche** dans le jeu et le lanceur, avec un faux serveur : compte à rebours, compteur, « Jouer contre un robot maintenant », démarrage automatique, hors connexion, proposition de fin de partie. Test 2.
3. **Worker** : Rencontre, Duel en mode relayé (cadenceur et simulation dans le Durable Object), Budget, `/tr/attente` ; migration `v3` ; `scripts/multijoueur.mjs` complété. Tests avec de faux Durable Objects, puis test 4 avec `wrangler dev`. Non-régression du tour par tour.
4. **Pair-à-pair** : WebRTC dans le lanceur, signalisation par le Duel, hibernation, pair horloge, bascule vers le relais au bout de 5 s et en cours de partie, journal des connexions. Test 3.
5. **Désynchronisation, déconnexion, reprise, prise de relais par le robot**. Test 5.
6. **Mesure des coûts** : instrumentation (durée d'éveil, messages reçus et envoyés, lignes écrites, CPU par tick) mesurée sous `wrangler dev`, puis sur une vraie partie de 15 min une fois en ligne ; rédaction de `docs/couts-temps-reel.md` (mesuré et estimé séparés).
7. **Intégration** : `validate-games.mjs` (branche `"temps_reel"`), `docs/multijoueur.md` (renvoi), `CONSIGNES-JEU.md` (court paragraphe), politique de confidentialité (fr, en) selon la décision du point 11.1, `CLAUDE.md` section 14, pull request. Puis essai du propriétaire sur deux téléphones (wifi et 4G, 10 min, pair-à-pair et relayé).

## 13. Non-régression du tour par tour

- Aucun changement de `public/multijoueur/moteur.js`, `lanceur.js`, `multijoueur/src/partie.js`, `accueil.js`, ni de leur protocole ; les adresses `/ws`, `/partie`, `/etat`, `/presence` gardent leur comportement (`/etat` gagne seulement une ligne `tempsReel`).
- Nouvelle migration `v3` qui **ajoute** des classes, sans toucher `v1` et `v2`.
- `play.js` : le branchement temps réel est choisi par `jeu.temps_reel` ; les jeux tour par tour gardent exactement le chemin actuel.
- `tester-multijoueur.mjs --navigateur` relancé à chaque étape.

## 14. La boucle de nuit fabrique des jeux temps réel (17 décembre 2026)

Décision du propriétaire du 17 décembre 2026 : les jeux multijoueurs de la boucle de nuit sont désormais des **jeux de fête en temps réel** de 2 à 8 joueurs (manches de 2 à 5 minutes, un geste simple, robots aux places libres), avec `MULTI_BOUCLE` = 1. Depuis le 23 décembre 2026 (décision du propriétaire : chaque nuit un jeu 13+ et un jeu tout public), **une nuit sur deux** : le jeu tout public est tantôt solo, tantôt multijoueur (`idees.mjs choisir … --alterne`). Pas de nouvelle variable : `MULTI_BOUCLE` garde son rôle (nombre de jeux multijoueurs, ces nuits-là), et l'agent ne propose plus de jeux au tour par tour (`docs/multijoueur.md`, section 11).

- **Idées** (`scripts/idees.mjs`) : une idée multijoueur de l'agent porte `"multijoueur": true`, `"temps_reel": true` et `"places"` (2 à 8) ; une idée au tour par tour de l'agent est refusée à l'ajout et n'est plus jamais choisie (celles déjà en file y restent) ; une idée au tour par tour **du propriétaire** est encore fabriquée comme avant. Les besoins du concours (`idees.mjs besoins --multi`) et le quota `--multi` ne comptent que les idées que la boucle peut fabriquer. `controler` vérifie qu'un jeu tiré d'une idée en temps réel a `"temps_reel": true`, pas de `"multijoueur"`, et les `"places"` de l'idée.
- **Concours d'idées** (`docs/boucle/idees.md`, section 4 ; `jury.md`) : la catégorie « tout public multijoueur » a son propre classement et garde 3 idées retenues d'avance ; les juges les notent comme une partie entre amis et comme un jeu solo contre des robots (même seuil de 7,5).
- **Fabrication** (`docs/boucle/fabrication.md`, section 9) : l'agent créateur lit `docs/gabarit-temps-reel.md` (modèle annoté tiré de `games/serpentin/` et `games/bataille-des-cellules/`), puis les sections 2, 5, 8 et 16 de ce document ; `tester-temps-reel.mjs <id> --rapide` pendant le travail, `--navigateur` jusqu'à « Temps réel : tout est bon ». La fiche reçoit `"temps_reel": true` et les `"places"` de l'idée.
- **Vérification (étape d)** : `tester-temps-reel.mjs <id> --navigateur` bloquant (code 1 : jeu refusé ; code 2 : panne de l'outil, rien n'est décidé) : simulation (entiers, rejeu, robots des trois niveaux, équité, `"places"` égal aux joueurs du plus grand mode), Worker simulé, puis le jeu dans le lanceur contre `wrangler dev` (partie contre le robot sans réseau, pair-à-pair, relais, partie à 3 et à 4, **partie privée par code** : test 9, obligatoire pour les jeux ajoutés depuis le 19 décembre 2026, coupures). Environ 12 minutes sur un PC pour Serpentin ; l'étape du robot a 50 minutes au plus. Le relecteur ajoute le point bloquant « Temps réel » (`CONSIGNES-JEU.md`, section 7).
- **Contrôle des outils** : `validate.yml` fait jouer Serpentin dans le navigateur (`--navigateur`) quand le moteur, le lanceur, le Worker ou le testeur changent, pour que l'essai de la boucle marche toujours sur une machine de GitHub.
- **Déploiement** : `multijoueur.yml` est relancé après les fusions de la boucle ; la version du Worker suit l'empreinte de chaque simulation (`scripts/multijoueur.mjs --version`) : un nouveau jeu temps réel le redéploie.
- **Coût** : chaque nouveau jeu temps réel partage le même Budget (`/tr/etat`, `docs/couts-temps-reel.md`) ; à surveiller par le propriétaire, plan payant seulement si besoin.

## 15. Hors périmètre

- Jeux de tir **entre joueurs** où la latence se joue à la milliseconde (prédiction du geste et correction : architecture différente, à cadrer plus tard). Un jeu de tir en coopération contre des aliens tenus par la simulation est possible (section 17), et un combat entre joueurs à vitesse modérée, sans prédiction, aussi : Rotors Rivaux (section 22).
- Spectateurs, parties entre amis par le bouton « Rejoindre » (possible plus tard avec le même Duel). Plus de 2 joueurs : fait (section 16).

## 16. Modes à plusieurs joueurs et choix de la carte (12 novembre 2026)

Demande du propriétaire, après l'essai réussi du 1 contre 1 sur deux téléphones : chacun pour soi à 3 et à 4, à deux contre des robots, choix de la carte. Appliqué à **Nova Dominion** ; Les Petites Planètes reste en 1 contre 1 (sa simulation n'a pas de modes) et marche exactement comme avant.

### Contrat (facultatif) de la simulation

- `camps` devient le **nombre de camps au plus** (2 à 8) ; une partie en a `config.camps` (`etat.ctl` a cette longueur). Le camp « système » des ordres de contrôle reste `camps` (le maximum) : rien ne change pour un jeu à 2 camps.
- `modes` : `{ <id>: { equipes: [équipe de chaque camp], robots: [camps toujours tenus par un robot] } }` ; le premier est le mode par défaut ; le camp 0 est toujours un vrai joueur (le premier arrivé, pair horloge). `cartes` : identifiants des cartes qu'on peut choisir.
- `JEL_TR.configMode(sim, { mode, carte, niveau }, humains, graine)` donne la configuration d'une partie : `{ ligne: 1, mode, carte, niveau, camps, ctl }` ; les vrais joueurs prennent les places humaines du mode dans l'ordre d'arrivée, les autres places sont des robots du niveau choisi ; carte au hasard (`'*'`) tirée de la graine. **Le même calcul** sert dans le jeu (partie contre les robots, `humains` = 1) et dans la Rencontre (partie en ligne).
- `fin(etat)` renvoie `gagnant` = l'**équipe** gagnante (−1 : égalité), `scores` (un par camp) et `equipes`.

### Nova Dominion

| Mode | Camps (équipes) | Vrais joueurs | Carte |
| --- | --- | --- | --- |
| `1v1` 1 contre 1 | 2 (0, 1) | 2 | 64 cases |
| `ffa3` chacun pour soi à 3 | 3 (0, 1, 2) | 2 ou 3 | 80 cases |
| `ffa4` chacun pour soi à 4 | 4 (0, 1, 2, 3) | 2 à 4 | 80 cases |
| `2v2` 2 contre 2 | 4 (0, 1, 0, 1 : les joueurs arrivés alternent les équipes) | 2 à 4 | 80 cases |
| `equipe2` à deux contre 2 robots | 4 (0, 0, 1, 1) | 2 | 80 cases |
| `equipe1` à deux contre 1 robot (1 200 cristaux au lieu de 600) | 3 (0, 0, 1) | 2 | 64 cases |

Cartes : les 5 thèmes du jeu (Mars, Europa, Io, Séléné, Titan) ou « au hasard ». Une place sans joueur est tenue par l'IA du jeu au niveau choisi. Fin : une seule équipe a encore des forces ; au bout de 15 minutes, la meilleure équipe encore en jeu aux points (somme de ses camps). Un joueur éliminé alors que la partie continue voit « Tu es éliminé » : **Regarder la suite** (carte dévoilée) ou **Quitter la partie**. Bilan : score de chaque camp, points de mon équipe contre la meilleure autre au temps.

### Recherche (Rencontre)

- `/tr/ws?…&mode=&carte=&niveau=` ; les joueurs d'un même mode sont réunis en **groupes, par ordre d'arrivée** : cartes compatibles (même carte, ou l'un des deux « au hasard » : le groupe prend la première carte choisie) ; pour un mode avec des robots adverses (`equipe1`, `equipe2`), même niveau de robots aussi. Le premier arrivé (camp 0) fixe le niveau des robots des places libres.
- Groupe complet → la partie commence aussitôt. Sinon, `{ t: 'lancer' }` (bouton « Lancer avec n joueurs », visible dès 2 joueurs réunis, ou fin des 15 s de l'un d'eux) commence avec les présents, robots aux places libres ; seul → `refus` « personne » : partie contre les robots sur l'appareil, dans le même mode et sur la même carte.
- `attente { n, max }` : taille du groupe et places humaines du mode. `trouve` ajoute `humains` (camps des vrais joueurs) et `systeme`.

### Pair-à-pair en étoile, relais, départs

- Le **camp 0 est le pair horloge, relié directement à chacun des autres** ; les autres ne sont reliés qu'à lui (`sdp`/`ice` avec `vers` à l'aller, `de` au retour ; le Duel refuse tout autre chemin). Le mode p2p est décidé quand **tous** les liens sont ouverts ; sinon, au bout de 5 s, **toute la partie** passe au relais (un seul Durable Object, quel que soit le nombre de joueurs). Entre réseaux mobiles, le lien direct échoue plus souvent qu'à deux : à 3 ou 4, le relais sera plus fréquent.
- Pair horloge : ordres, hachages, signes de vie et absence **par joueur** ; un joueur muet → bandeau « Un autre joueur a un problème de réseau… » chez tous (le pair horloge prévient les autres), puis robot au bout de 10 s ; il reprend la main à son retour.
- **Départ volontaire** (Quitter la partie) : `{ t: 'quitte' }` au pair horloge et au Duel → robot à sa place tout de suite (pas 10 s plus tard), sans bandeau. Plus qu'un seul vrai joueur : il continue contre les robots sur son appareil (`refus` « adversaire » ; le relais s'arrête, plus de durée facturée) ; un secours n'est accordé qu'avec au moins deux joueurs encore là.
- Le Duel ne termine plus la partie quand un joueur la quitte (avant : message `fin`) : seule une vraie fin de partie l'arrête.

### Messages ajoutés (protocole temps réel 2)

| Sens | Message |
| --- | --- |
| client → Rencontre | paramètres `mode`, `carte`, `niveau` ; `{ t: 'lancer' }` |
| Rencontre → client | `attente { n, max }`, `trouve { …, humains, systeme }`, `refus { raison: 'personne' }` |
| client ↔ Duel | `sdp`, `ice` avec `vers` / `de` ; `quitte` |
| pair ↔ pair | `quitte` (joueur → horloge), `reseau { camp, ok }` (horloge → joueurs) |
| jeu → lanceur | `chercher { proto, config: { mode, carte, niveau } }`, `lancer` |
| lanceur → jeu | `attente { n, max }`, `trouve { …, humains }`, `reseau { …, camp }` |

`PROTOCOLE` (moteur jel-tr) passe à 2 : un jeu gardé sur l'appareil avec l'ancien moteur joue contre le robot jusqu'à sa mise à jour.

### Contrôles (`tester-temps-reel.mjs`)

- Simulation : pour chaque mode, configuration des places, partie où chaque vrai joueur donne des ordres (un joueur part au tick 300 : robot ; ordres tirés d'un hasard à graine, partie rejouée avec d'autres ordres si elle finit avant ce départ, 10 essais au plus), rejeu et reprise depuis un instantané identiques ; partie entre robots jusqu'au bout (elle finit, gagnant valide). Mesuré le 12 novembre 2026 : 0,16 à 0,39 ms de calcul par tick du moteur, instantanés de 36 à 82 Ko à 4 minutes ; parties entre robots de 5 à 15 minutes. Deux parties de modes différents jouées en alternance dans la même mémoire donnent le même état que seules : un Durable Object (et plusieurs Duel voisins) partagent les variables du bloc jel-sim ; Nova Dominion gardait ses tableaux de recherche de chemin à la taille de la dernière carte créée (64 ou 80 cases), et le serveur divergeait dès le premier contrôle (trouvé par le test 4 à quatre joueurs) : ils sont refaits quand la taille change. **Règle : rien de ce que lit la simulation ne doit vivre hors de l'état**, sauf des caches qui ne dépendent que de leurs paramètres.
- Worker (faux Durable Objects) : groupes par carte, « lancer » à 2 sur 4 places, groupe complet de 4, relais à quatre sans écart, signalisation en étoile, départ volontaire, dernier joueur restant, niveau des robots adverses.
- `--wrangler` : test 4 à quatre joueurs (latence 150 ms, coupures). `--navigateur` : test 7, trois joueurs en étoile (pair-à-pair, puis relais forcé) et partie à 4 places lancée à 2 par le bouton.
- Serveur TURN payant.

## 17. Jeu coopératif, partie privée, jeu d'action (14 novembre 2026)

Demande du propriétaire : un vrai mode coopératif en ligne pour **Le Dernier Sas** (`games/le-dernier-sas/`, jeu de tir en vue subjective, 13 ans et +, `docs/cadrage-dernier-sas.md`) : 2, 3 ou 4 joueurs dans la même équipe contre les vagues d'aliens, « Partie rapide » et « Partie privée » avec un code de salon. Le jeu se branche sur le moteur des sections 5 à 16 : aucune nouvelle couche réseau. Les Petites Planètes et Nova Dominion marchent comme avant (`PROTOCOLE` reste à 2 : ce qui est ajouté est facultatif, un jeu gardé sur un appareil avec l'ancien moteur joue encore en ligne).

### Un jeu coopératif dans le contrat de la simulation

- Un seul mode, `modes: { coop: { equipes: [0, 0, 0, 0], robots: [] } }` : quatre camps dans la même équipe, de 1 à 4 vrais joueurs ; **une place libre est un robot coéquipier** (`ctl` 1 à 3, niveau 2 par défaut), un joueur parti ou absent aussi. « Partie rapide » lancée à 2 : 2 joueurs et 2 robots.
- `depart(graine, config)` lit `config.camps` et `config.ctl` (donnés par `JEL_TR.configMode`, le même calcul dans le jeu et dans la Rencontre). L'échelle des vagues est **fixée au départ** (`etat.ech` : un joueur compte 1, un robot 0,5) et ne change plus quand un joueur part ou revient : nombre d'aliens, points de vie du sas, prime de fin de vague (partagée à parts égales).
- `fin(etat)` : il n'y a pas d'équipe gagnante. `{ gagnant: -1, scores (un par camp de la partie), equipes, tues, raison, vague }` à la défaite (sas détruit, ou toute l'équipe à terre), `null` avant.
- Le robot (`bot`) est un coéquipier : il garde le sas, achète de quoi se battre pendant la préparation (fusil, munitions ; niveau 2 : une tourelle à son poste et des soins ; niveau 3 : amélioration, grenades), tire sur l'alien le plus proche (précision et coups au point faible selon le niveau), va relever un coéquipier à terre et va chercher les derniers aliens d'une vague. Il ne modifie pas l'état : il sert aussi d'« humain » d'essai au robot de contrôle.
- **Jeu de tir dans un moteur à ticks** (`docs/cadrage-dernier-sas.md`, section 5) : le joueur est maître de sa position (ordre `BOUGER`, 10 fois par seconde au plus), le tireur dit qui il touche (ordre `TIRER`), tout le reste est dans la simulation. Tick de 50 ms, délai d'entrée d'un tick, hachage tous les 50 ticks, état en nombres à virgule (`flottants: true`, + − × ÷ et `JEL_TR.flottant`), sans `exporter` (l'état est un simple objet JSON de quelques Ko : instantané de 6 Ko à 4 joueurs).
- **Solo et en ligne par le même moteur** : la partie du bouton « Jouer » est une partie `local()` à un seul personnage (`config.joueurs`), gardée par la sauvegarde (`partie.s.instantane()`) et reprise par `local({ …, snap })` ; la démonstration de l'écran titre est une autre `Partie` (`ctl: [3]`), jamais `JEL_TR.derniere`.

### Ce qui a changé dans le moteur commun (sans changer le protocole)

| Fichier | Ajout |
| --- | --- |
| `public/temps-reel/moteur.js` | `local({ …, snap })` : reprise d'une partie gardée ; `chercher` envoie le rythme de la simulation (`tickMs`, `delai`) et, pour une partie privée, `config.salon` et `config.creer` (attente `salonMs` : 10 min, au lieu des 15 s de `rechercheMs`) ; événement `{ type: 'salon', raison: 'inconnu' | 'pris' }` ; `codeSalon()`, `salonValide()`, `ALPHABET_SALON` |
| `public/temps-reel/lanceur.js` | paramètres `salon` et `creer` de la recherche ; battement toutes les 20 s de la connexion de recherche (réponse automatique, gratuite) ; **horloge du pair horloge au rythme de la simulation** (avant : toujours 100 ms et 2 ticks de délai, un jeu à 50 ms aurait tourné deux fois trop lentement en pair-à-pair) ; **ordres groupés** en relais |
| `multijoueur/src/temps-reel/routes.js` | `/tr/ws?…&salon=<code>[&creer=1]` : code contrôlé (400 s'il est mal formé) |
| `multijoueur/src/temps-reel/rencontre.js` | groupes par code de salon ; refus `salon-inconnu` et `salon-pris` ; attente de 15 min pour un salon ; les joueurs d'un salon ne sont pas comptés par `/tr/attente` |
| `multijoueur/src/temps-reel/duel.js` | message `ol` (ordres groupés) ; `bienvenue` annonce `lots: true` |

### Partie privée (code de salon)

- Le code a **4 caractères parmi 31** lettres et chiffres qu'on ne confond pas (ni I, L, O, ni 0, 1 : `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, un peu moins d'un million de codes). Il est **tiré sur l'appareil de celui qui crée la partie** et affiché en très gros ; ses amis le saisissent avec des **touches à l'écran** (ou au clavier d'un ordinateur) : aucun champ de texte, aucun message entre joueurs (règle du site).
- Recherche : `/tr/ws?…&salon=K7QP&creer=1` pour celui qui ouvre le salon, `&salon=K7QP` pour ceux qui le rejoignent. La Rencontre réunit seulement les joueurs du même code (et du même mode), jamais avec ceux de la partie rapide. Un code que personne n'a ouvert : `{ t: 'refus', raison: 'salon-inconnu' }` (le jeu revient au pavé de touches avec « Aucune partie n'attend avec ce code. ») ; un code déjà pris par un autre salon : `'salon-pris'` (le jeu en tire un autre, sans rien dire).
- Attente : 10 minutes au plus côté appareil (`salonMs`), 15 côté serveur (`SALON_MAX_MS`) ; les connexions hibernent (aucun coût), un battement toutes les 20 s garde la connexion ouverte. **N'importe quel membre** lance la partie (`lancer`, dès 2 joueurs) ; salon complet (4) : elle commence aussitôt ; au bout des 10 minutes, elle commence avec ceux qui sont là (seul : robots sur l'appareil).
- Le code n'est gardé que dans la connexion de recherche, le temps de l'attente : ni dans le stockage, ni dans la configuration de la partie, ni dans les journaux. Politique de confidentialité (fr, en) complétée.
- Si la connexion de recherche se ferme pendant l'attente (réseau perdu), la partie commence sur l'appareil avec des robots : il faut recréer ou rejoindre le salon (pas de reconnexion automatique au salon : limite connue).

### Ordres groupés d'un jeu d'action (relais)

Un jeu d'action envoie des dizaines d'ordres par seconde (position 10 fois par seconde, un ordre par tir). En relais, chaque ordre était un message reçu par le Duel (1/20 de requête) et le Duel ferme la connexion au-delà d'un certain débit (`DEBIT_MAX`). Le lanceur groupe donc les ordres : `{ t: 'ol', l: [[seq, ordre], …] }`, **un message toutes les 50 ms au plus** (100 ms avant le 23 décembre 2026 : section 31 ; 2 000 caractères au plus, 60 ordres au plus lus par le Duel). Il ne le fait que pour un jeu dont le tick fait moins de 100 ms (Les Petites Planètes et Nova Dominion envoient toujours leurs ordres un par un, comme avant) et si le Duel l'annonce (`bienvenue` avec `lots: true`) : pendant une mise en ligne où le site et le Worker n'ont pas la même version, les ordres partent un par un comme avant. En pair-à-pair, rien ne change (les messages entre appareils ne coûtent rien).

Coût estimé d'une partie relayée à 4 joueurs qui bougent et tirent sans arrêt : 20 messages par seconde et par joueur au plus, soit 4 800 requêtes pour 20 minutes (le quota gratuit est de 100 000 par jour) ; la durée facturée ne change pas (un seul Durable Object, 150 Go-s pour 20 minutes, comptés par le Budget). **Le Budget ne compte toujours que la durée**, pas ces requêtes : à surveiller si le jeu est beaucoup joué en relais (`docs/couts-temps-reel.md`).

### Messages ajoutés (protocole temps réel 2, inchangé)

| Sens | Message |
| --- | --- |
| client → Rencontre | paramètres `salon`, `creer` |
| Rencontre → client | `refus { raison: 'salon-inconnu' | 'salon-pris' }` |
| Duel → client | `bienvenue { …, lots: true }` |
| client → Duel | `ol { l: [[seq, ordre], …] }` |
| jeu → lanceur | `chercher { proto, config: { mode, niveau, salon, creer }, tickMs, delai }` |
| lanceur → jeu | `solo { raison: 'salon-inconnu' | 'salon-pris' }` (événement `salon` du moteur) |

### Dans le jeu

- Écran titre : « Jouer » (seul, inchangé), « Jouer en ligne » (`data-tr="jouer"`) → « Partie rapide » (`data-tr="rapide"`), « Créer une partie privée » (`data-tr="creer"`), « Rejoindre avec un code » (`data-tr="rejoindre"`, pavé de touches `data-touche`). Écran de recherche ou de salon : code en très gros (`#trCode`), joueurs réunis sur 4 (`#trJoueurs`), compte à rebours de la partie rapide, « Lancer avec n joueurs » (`#trLancer`, dès 2), « Jouer avec des robots maintenant » (`data-tr="robot"`), « Annuler ».
- Hors connexion, site de test, serveur absent ou personne : la même partie sur l'appareil avec trois robots coéquipiers, tout de suite ou au bout des 15 s (jamais d'écran bloqué). Le temps s'arrête alors dans la boutique et le menu, comme seul.
- En ligne : coéquipiers visibles (couleur, étiquette « Joueur 2 », « Robot 3 » : aucun pseudo), leurs tirs, leur vie, points verts du radar ; un coéquipier à terre a un anneau rouge et une étiquette ; on le relève en restant 3 s près de lui (jauge) ; pas de pause (le menu s'ouvre, la partie continue) ; boutique sans arrêt du temps (compte à rebours, « prêts » de chacun) ; « Quitter la partie » : un robot prend la place ; bandeau de réseau (`#reseau`) ; bilan par joueur à la fin ; expérience et grade comme seul. Une partie en ligne n'est jamais gardée pour « Continuer ».
- **Durée** : une partie relayée s'arrête sur le serveur au bout de 20 minutes (`DUREE_MAX_MS`), une partie en pair-à-pair perd son Duel à 21 minutes ; chaque joueur continue alors sur son appareil avec des robots (« Partie en ligne terminée : tu continues avec des robots »). Une survie sans fin peut durer plus : limite connue, liée au Budget (décision du propriétaire).

### Contrôles (`tester-temps-reel.mjs`)

Un jeu coopératif s'annonce par `essais: { cooperatif: true, ordres, variete, parties }` dans `JEL_SIM`. Le robot de contrôle remplace alors les duels entre robots (taux de victoire, équité des camps) par ce qui a un sens :

- **Simulation** : parties à 4, 2, 1 et 3 vrais joueurs (ordres d'essai de `essais.ordres`), un joueur part au tick 1 500 et revient au tick 2 500 ; journaux rejoués deux fois et depuis un instantané ; aucun nombre non fini ; modes (configuration des places, rejeu, reprise) ; deux parties jouées en alternance dans la même mémoire ; **la partie entre robots finit par une défaite** (jamais d'équipe gagnante, un score par camp) ; **les robots de niveau 3 vont plus loin que ceux de niveau 1** (score moyen) ; variété des débuts de partie.
- **Worker** (faux Durable Objects) : partie rapide lancée à 2 puis à 3 (robots aux places libres), groupe complet de 4 (relais sans écart), ordres groupés, départ d'un joueur (robot tout de suite), partie privée (3 joueurs du même code ; code inconnu, code pris, code mal formé refusés ; un joueur de la partie rapide n'y entre jamais ; `/tr/attente` ne compte pas le salon ; le salon attend plus de 25 s).
- **`--wrangler`** : test 4 à 2 (lancé), à 4 et en partie privée à 3 ; test 5 (coupure de 12,5 s).
- **`--navigateur`** : joueur seul (robots en moins de 16 s, aucune requête), hors ligne, pair-à-pair et relais forcé à 2 (lancés par le bouton), partie à 4 places lancée à 2, **test 8** (partie privée à 3 par le pavé de touches, code inconnu, départ d'un joueur par le menu), test 6 (coupures).
- Quand plusieurs jeux sont contrôlés, les tests du Worker, de wrangler et du navigateur portent sur le premier jeu d'affrontement (comme avant), puis sur le premier jeu coopératif.

Mesuré le 14 novembre 2026 (Node, machine de développement) : 0,05 ms de calcul par tick ; quatre robots de niveau 1 tiennent en moyenne jusqu'à la vague 4, de niveau 2 jusqu'à la vague 7, de niveau 3 jusqu'à la vague 8.

### Ce qui reste

- Essai sur de vrais téléphones (2 à 4), en wifi et en 4G.
- Requêtes d'une partie relayée non comptées par le Budget ; durée maximale de 20 minutes d'une partie en ligne.
- Pas de reconnexion automatique à un salon privé pendant l'attente ; pas de bouton « Rejoindre » d'un ami, pas de pseudo, pas de crédit d'expérience du profil du site pour les parties en ligne.

## 18. Jeu de course : Toboggan Turbo (15 novembre 2026)

Demande du propriétaire : pouvoir jouer à **Toboggan Turbo** (`games/toboggan-turbo/`, course de bouées en 3D, 8 concurrents, 7 ans et +) avec d'autres joueurs. Le jeu se branche sur le moteur des sections 5 à 17, sans rien y changer (`PROTOCOLE` reste à 2, aucun fichier du moteur, du lanceur ni du Worker n'est modifié).

### La course dans le contrat de la simulation

- **Toute la course est dans `jel-sim`** : réglages (`CONFIG`), génération du parc, physique, robots, objets. Le bloc n'utilise plus Three.js : la courbe de la piste (Catmull-Rom centripète, tranches d'un mètre) est écrite avec les quatre opérations et `JEL_TR.flottant` (`sin`, `cos`, `atan2`, `sqrt`), le hasard est gardé dans l'état (`etat.g`), `exp(−x)` est remplacé par une fraction. Le même parc et la même course, au chiffre près, sur tous les appareils et sur le serveur.
- **Rien de lourd dans l'état** : la piste (tableaux typés, grille, table des sauts, pièces, boîtes et plaques posées) est refaite d'après le numéro du parc et gardée dans un cache indexé par ce numéro ; l'état ne contient que les 8 bouées, les délais de retour des pièces et des boîtes, les flaques et les canards (instantané de 9 Ko). `flottants: true`, sans `exporter` : le moteur garde l'état précédent, le jeu dessine une position intermédiaire (`vueCourse`).
- **Places** : `camps: 4`. Deux modes, `duel` (2 places, mode par défaut) et `course` (4 places) ; les autres bouées (6 ou 4) sont toujours des robots du parc, conduits dans `pas` (`bot()` ne renvoie rien). Une place de joueur tenue par un robot (place libre, joueur parti ou absent) roule au niveau donné par `etat.ctl` (adresse et vitesse : `CONFIG.robotsPlace`). Grille de départ tirée de la graine (équité des camps).
- **Cartes** : quatre parcs (`lagon`, `crique`, `jungle`, `nuit` : les niveaux solo 3, 8, 13 et 18) ou « au hasard ».
- **Ordres** : `[1, mode, valeur]` (commande : volant direct de −100 à 100, ou position visée sur la paroi en millièmes de radian pour le doigt qui glisse), `[2]` (utiliser l'objet), `[3, bouée]` (dessin de sa bouée, avant le départ : en ligne, toutes les bouées ont les mêmes forces). Le jeu n'envoie la commande que lorsqu'elle change, un ordre par tick au plus (ordres groupés en relais : tick de 50 ms).
- **Rythme** : tick de 50 ms, délai d'entrée d'un tick, trois pas de physique d'un soixantième de seconde par tick (la même physique qu'en solo).
- **Fin** : quand toutes les places de joueurs sont arrivées (10 secondes de plus pour les autres bouées), ou au bout de 5 minutes ; `gagnant` = la place la mieux classée, un score par place.
- **Sons et effets** : liste `sorties` du bloc, hors de l'état (jamais lue par la simulation, vidée par le jeu ; sur le serveur, elle est vidée dès qu'elle dépasse 400 entrées).
- **Le solo ne passe pas par le moteur** : les 20 niveaux gardent leur boucle à 60 images par seconde, avec les mêmes fonctions (`creerCourse`, `majCourse`) ; les améliorations et les forces des bouées ne comptent qu'en solo.

### Dans le jeu

Écran titre : « Jouer » (solo, inchangé) et « Jouer en ligne » (`data-tr="jouer"`) → choix du mode (`data-act="trMode"`), du parc, puis « Partie rapide » (`data-tr="chercher"`), « Créer une partie privée » (`data-tr="creer"`) ou « Rejoindre avec un code » (`data-tr="rejoindre"`, pavé de touches `data-touche`). Salon : code en gros (`#trCode`), joueurs réunis (`#trJoueurs`), « Lancer avec n joueurs » (`#trLancer`), « Jouer contre des robots maintenant » (`data-tr="robot"`). En course : les autres joueurs s'appellent « Joueur 2 », « Joueur 3 » (aucun pseudo), le menu de pause n'arrête pas la course, bandeau de réseau (`#reseau`), bilan avec le classement des 8 bouées ; une course en ligne donne des pièces, mais ni étoiles, ni record, ni niveau débloqué. Hors connexion, site de test ou personne : la même course contre des robots, sur l'appareil.

### Contrôles

`node scripts/tester-temps-reel.mjs toboggan-turbo` (15 novembre 2026) : rejeu et reprise identiques, modes, robots (difficile contre facile 95 %, moyen contre facile 90 %, difficile contre moyen 85 %, équité 22 sur 40), Worker avec de faux Durable Objects (relais à 2 et à 4, absence, reprise, pair-à-pair, cartes, « lancer »). 0,18 ms de calcul par tick.

### Ce qui reste

- Essai sur de vrais téléphones (2 à 4), en wifi et en 4G : le délai entre le geste et la bouée (un tick, plus le trajet réseau) n'a été jugé que sur un ordinateur.
- Une course ne dure qu'une à deux minutes : pas de reprise d'une course en ligne après sa fin, pas de revanche automatique (on relance une recherche).

## 19. Jeu de conquête : Poussière d'Empire (23 novembre 2026)

Le jeu de campagne **Poussière d'Empire** (`games/poussiere-d-empire/`) reçoit des parties à plusieurs (2 à 4 joueurs, 8 modes, 5 cartes en 3 tailles, capacités au choix) ; tout est décrit dans `docs/cadrage-poussiere-d-empire.md`, section 21. Le moteur, le lanceur et le Worker ne changent pas. Deux usages du contrat à connaître :

- **Réglages dans les identifiants** : la taille de la carte et les capacités sont dans l'identifiant de la carte (`<monde><taille><capacités>`, 54 cartes) ; la Rencontre ne compare que des identifiants exacts (ou « `*` »), elle réunit donc seulement des joueurs qui ont tout choisi pareil.
- **Partie privée sans choix pour celui qui rejoint** : la première lettre du code de salon donne le mode (rang dans `ALPHABET_SALON` modulo le nombre de modes ; le créateur tire des codes jusqu'à tomber juste) ; celui qui rejoint envoie la carte « `*` », le groupe prend celle du créateur.
- **Chacun se voit en camp 0** : le jeu donne au rendu une vue de l'état où le camp du joueur et le camp 0 sont échangés ; les ordres (numéros de régions) partent tels quels.
- Les données du jeu et sa simulation sont dans le même bloc `jel-sim` (le Worker ne recopie que ce bloc).

## 20. Jeu d'infiltration coopératif : Casse en Douce (28 novembre 2026)

**Casse en Douce** (`games/casse-en-douce/`, cadrage : `docs/cadrage-casse-en-douce.md`) est le deuxième jeu coopératif du moteur, après Le Dernier Sas. Le moteur, le lanceur et le Worker ne changent pas ; `PROTOCOLE` reste le même.

- **Places libres vides** (`essais: { cooperatif: true, placesVides: true, … }`) : une place sans joueur n'est pas un robot coéquipier (un robot repéré gâcherait l'infiltration). Un camp tenu par « le robot » (`ctl` ≠ 0 : place libre, joueur parti ou coupé) est un voleur absent, que les gardes ne voient pas ; `bot()` ne renvoie aucun ordre. Si le joueur revient, son voleur reparaît où il était.
- **Contrôle** (`tester-temps-reel.mjs`, fonction `placesVides`) : la comparaison des niveaux de robots n'a pas de sens ici. À la place : une partie sans aucun joueur doit finir seule (abandon), et des missions jouées par les voleurs d'essai du jeu (`essais.ordres`) à 1, 2, 3 et 4 joueurs doivent toutes finir, avec un score par camp et sans équipe gagnante.
- **Le joueur est maître de son corps** : l'appareil déplace son voleur tout de suite et envoie sa position (ordre `BOUGER`, 10 fois par seconde au plus, en millimètres et milliradians) ; la simulation la valide (vitesse, murs) et fait tout le reste : gardes, caméras, lasers, portes, butin, alerte. Une action longue (crocheter, découper une vitrine) est lancée par un ordre et comptée par la simulation.
- **Tick de 50 ms** (`reglages: { tickMs: 50, delaiEntree: 1 }`), comme Le Dernier Sas ; lieux décrits par des plans bâtis à la première utilisation et gardés en mémoire (ils ne sont pas dans l'état : l'instantané reste petit, 4 à 6 Ko).
- **`config.niveau`** (1 à 3) est le contrat choisi, pas le niveau de robots ; `config.carte` est le lieu.

## 21. Jeu à rôles cachés : Qui a jeté le sort ? (12 décembre 2026)

**Qui a jeté le sort ?** (`games/qui-a-jete-le-sort/`, cadrage : `docs/cadrage-qui-a-jete-le-sort.md`) est le premier jeu à rôles secrets du moteur ; il a 8 places, comme Rotors Rivaux (section 22). Le moteur, le lanceur et le Worker ne changent pas ; `PROTOCOLE` reste le même.

- **Rôles cachés, lockstep accepté** (décision du propriétaire) : chaque appareil fait tourner toute la simulation, donc l'état contient les rôles de tous. Rien à l'écran ne les montre (le jeu ne lit l'état qu'à travers un filtre, `QJS.vue(etat, moi)`), mais un joueur qui ouvre les outils de développement d'un ordinateur peut les lire. Un vrai secret demanderait un serveur arbitre : hors périmètre.
- **Un seul mode, une seule « équipe » pour le moteur** (`modes: { partie: { equipes: [0, 0, 0, 0, 0, 0, 0, 0] } }`) : le moteur ne sait pas qui est dans quel camp. `fin()` renvoie `gagnant: -1`, plus `camp` (0 ou 1 : le camp secret qui gagne), `raison` et un score par camp.
- **Robots dans le pas** : `bot()` ne renvoie rien ; le cerveau de chaque personnage est dans l'état et joue pour tout camp dont `ctl` n'est pas 0. Un joueur parti ou coupé est donc remplacé sur-le-champ par un robot qui garde son rôle, sa mémoire et ses soupçons ; les robots ne lisent que ce que leur personnage a vu.
- **Réglages par ordre** : la configuration de la Rencontre ne porte que le mode et les places. Pendant une courte préparation (6 s en ligne), l'hôte envoie ses réglages (ordre `REGLER` avec un rang) et chacun sa couleur préférée (ordre `STYLE`) ; les rôles sont tirés ensuite, de la graine.
- **Contrôle** (`tester-temps-reel.mjs`, fonction `rolesCaches`, choisie par `essais: { cooperatif: true, rolesCaches: true, … }`) : la comparaison des niveaux de robots d'un jeu coopératif n'a pas de sens ici (les robots sont dans les deux camps). À la place : des parties entre robots aux niveaux 1 à 3 doivent toutes finir, sans équipe gagnante pour le moteur, avec `camp` à 0 ou 1 et un score par camp ; chaque camp doit gagner au moins une fois ; six graines doivent donner au moins cinq débuts différents. Le reste (rejeu, reprise, Worker à 2, 3, 4 et 8 joueurs, salon privé, départs, navigateur) est commun aux jeux coopératifs.
- **Salon qui reste ouvert sans toucher au serveur** : à la fin d'une partie privée, chaque appareil retourne seul au salon du même code (il le rejoint, ou le rouvre s'il est le premier : refus `salon-inconnu` et `salon-pris` de la Rencontre). Un arrivant pendant la partie ouvre le salon du même code et y attend ; le départ est automatique 30 s après l'arrivée du deuxième joueur. Détail : cadrage du jeu, section 5 ; contrôle : test 10 du navigateur (`--navigateur`, réservé aux jeux `rolesCaches` ; avec `--salon`, la première partie est jouée jusqu'au bilan, puis « Rejouer » dans le même salon).
- **Coût** : tick de 100 ms, ordres rares (un changement de direction, une action) ; à 8 joueurs en étoile, l'hôte tient 7 liaisons. En relais, le Duel reçoit moins de messages qu'un jeu d'action à 4 (ordres rares, envoyés un par un : tick de 100 ms). Les garde-fous du Budget ne changent pas.

## 22. Combat entre joueurs : Rotors Rivaux (17 décembre 2026)

**Rotors Rivaux** (`games/rotors-rivaux/`, cadrage : `docs/cadrage-rotors-rivaux.md`) est le premier jeu du moteur où les joueurs se tirent dessus, et le premier jeu d'affrontement à 8 places. Le moteur, le lanceur et le Worker ne changent pas ; `PROTOCOLE` reste le même.

- **Sans prédiction** : chaque appareil joue la même simulation, avec un tick de délai (`reglages: { tickMs: 50, delaiEntree: 1 }`), et dessine une position intermédiaire entre les deux derniers états. Le délai entre le geste et l'hélico est d'un tick plus le trajet réseau (50 à 150 ms en wifi ou en 4G) : acceptable parce que les hélicos ont de l'inertie et que les balles sont des objets de la simulation (aucun tir instantané). Personne ne voit une version différente de la partie : pas de correction après coup.
- **Modes** : `duel` (2 places, premier mode, donc celui d'une recherche qui n'en précise aucun), `melee` (8 places) et `melee4` (4 places), chacun pour soi, sans robot imposé ; des robots prennent les places libres et ne sont révélés qu'au bilan. Une partie privée est toujours en `melee` (la Rencontre range un salon par code et par mode) : on la lance quand on veut, robots aux places libres.
- **Trois manches** de 1 min 30, chacune dans un environnement (glace, orage, volcan) ; `fin()` renvoie un score par camp, le camp gagnant (−1 en cas d'égalité) et le classement.
- **Débit** : le jeu n'envoie l'ordre de pilotage que lorsqu'il change (au plus toutes les 50 ms) ; tir tenu et relâché, bonus. En relais, les ordres groupés du lanceur gardent 20 messages par seconde et par joueur au plus (section 31). À 8 joueurs en étoile, l'hôte tient 7 liaisons (politique de confidentialité : il voit 7 adresses IP au plus).
- **Mesures** (17 décembre 2026) : état entier, 0,05 ms de calcul par tick à 8 hélicos, instantané de 1 à 3 Ko ; robots : le difficile bat le facile et le moyen à 100 % ; équité 26 sur 50.
- **Contrôles** : `tester-temps-reel.mjs rotors-rivaux` (simulation, Worker, wrangler, navigateur) et `scripts/tester-rotors-rivaux.mjs` (arènes, missions, modes, textes).

### Version 2 : difficulté, Survie et parties créées (17 décembre 2026)

Demande du propriétaire : « le jeu est trop difficile », un mode joueurs contre le PC, créer une partie et la rejoindre avec ou sans code. Ses décisions sont dans `docs/cadrage-rotors-rivaux.md`, section 1. Le jeu s'appuie sur les parties créées de la Rencontre (section 25, pull request à part, fusionnée avant celle du jeu). Le moteur ne change pas.

- **Difficulté** = `config.niveau` (1 à 3), le niveau des robots que `configMode` donnait déjà. En partie rapide, les difficultés se mélangent et le premier arrivé fixe celle des robots (choix du propriétaire, 18 décembre 2026) ; le jeu l'annonce au début de la partie quand elle diffère du choix du joueur.
- **Mode `survie`** : 4 camps d'une même équipe (`equipes: [0, 0, 0, 0]`), sans robot adverse dans `robots`. Les ennemis sont des hélicos de la simulation (`h.en`), hors des camps, pilotés par le code de la simulation et non par `bot()`. `fin()` renvoie `gagnant: -1` et `raison: 'survie'` ; le Worker et le profil n'ont rien à savoir de plus.
- **Parties créées** : « Créer une partie » envoie `creer=1&chef=1`, plus `ouvert=1` pour une partie ouverte à tous. « Rejoindre une partie » envoie `rejoindre=1`, « Rejoindre avec un code » `salon=<code>`. Le jeu lit le mode, la difficulté, le code, l'ouverture de la salle et `chef` dans le message d'attente du lanceur (`window`, `message`, `source === parent`), pendant l'attente seulement. Le créateur parti, le joueur arrivé juste après lui reçoit `chef` : il voit « Lancer » et « Le créateur est parti : c'est toi qui lances la partie maintenant. ».
- **Rejouer ensemble** : chacun essaie d'abord d'entrer avec le même code ; si personne ne l'a rouverte (`salon-inconnu`), il la rouvre et en devient le créateur (`salon-pris` : un autre l'a rouverte entre-temps, il y entre). Le jeu s'arrête au bout de 4 essais.
- **Contrôles** : `tester-rotors-rivaux.mjs` (Survie, difficulté) ; `testerPartiesCreees` de `tester-temps-reel.mjs rotors-rivaux`.

## 23. Jeu de rythme à 8 : Tempête de cocos (17 décembre 2026)

**Tempête de cocos** (`games/tempete-de-cocos/`, cadrage : `docs/cadrage-tempete-de-cocos.md`) est, après Rotors Rivaux (section 22), le deuxième jeu d'affrontement du moteur à 8 places, et le premier où l'on joue en équipes (`"places": 8`, 8 camps : 4 contre 4, chacun pour soi, 4 équipes de 2, tous contre la Grande Pieuvre). Le moteur, le lanceur et le Worker ne changent pas ; `PROTOCOLE` reste le même. (La section 21 est celle de « Qui a jeté le sort ? », développé le même mois sur une autre branche.)

- **Le coup est jugé à l'heure du geste** : l'ordre `FRAPPER [1, zone, kFrappe, msDansLeTick]` porte l'heure exacte du toucher sur l'appareil ; la simulation cherche l'objet ouvert de ce marin, à cette hauteur, le plus proche de cette heure (2 s dans le passé et 0,5 s dans le futur de l'état au plus). Le délai du réseau ne change donc pas le jugement ; un objet reste ouvert 2 s après son arrivée pour un geste relayé en retard.
- **Objets en horaires** : un objet est un départ et une arrivée en ms de partie, pas une position ; le dessin calcule la trajectoire. L'état reste petit (instantané de 2 à 4 Ko à 8 marins, 0,01 ms par tick).
- **Horloge d'affichage lissée** : l'appareil dessine à une heure qui suit l'horloge réelle et se recale doucement sur l'état (200 ms d'avance au plus) : un paquet en retard ne fige jamais un objet en l'air.
- **Mode dans le code de salon** : la Rencontre réunit les joueurs d'un même code et d'un même mode ; celui qui rejoint ne choisit rien : le mode est lu dans la première lettre du code (`modeDuCode` et `codePourMode` de `sources/tempete-de-cocos/jeu/60-menus.js`). La partie rapide ne propose que le 4 contre 4 (décision du propriétaire).
- **Pair-à-pair à 8** : en étoile, l'appareil du premier joueur arrivé voit l'adresse IP des 7 autres (politique de confidentialité).
- **Contrôle** : `tester-temps-reel.mjs tempete-de-cocos` (6 modes, robots, Worker) et `scripts/tester-tempete-de-cocos.mjs` (jugement, renvois, canon, 20 niveaux).

## 24. Jeux de fête à 8 : Jardin des Couleurs, Comètes Rebondissantes, Banquise en Miettes (17 décembre 2026)

**Jardin des Couleurs** (`games/jardin-des-couleurs/`, cadrage : `docs/cadrage-jeux-de-fete.md`) est le premier des trois jeux de fête à 8 joueurs, faits sur une enveloppe commune (`sources/fete-commun/`). Le moteur, le lanceur et le Worker ne changent pas.

- **8 camps**, tick de 50 ms (`reglages: { tickMs: 50, delaiEntree: 2 }`), robots tous les 2 ticks (`periodeBot: 2`).
- **Mode caché `duel` en premier** (2 places) : c'est le mode par défaut du moteur et du Worker (appariement à deux de `tester-temps-reel.mjs`) ; les écrans proposent `outils.MODES_MENU` (chacun pour soi à 8 et à 4, 4 contre 4, 4 équipes de 2). Le testeur prend pour le Worker le premier jeu non coopératif par ordre alphabétique : un jeu de fête qui trie avant `bataille-des-cellules` devient ce jeu-là.
- **Cartes** : les 8 jardins ; le jardin de la première manche est la carte (choisie, ou tirée par le serveur), les deux suivants sont tirés dans l'état. Un groupe de 8 vrais joueurs est rare : « Lancer avec n joueurs » ou fin des 15 s, robots aux places libres.
- **Robots cachés jusqu'au bilan** (choix du propriétaire) : pendant la partie, chacun n'est qu'une couleur ; le départ d'un joueur remplacé par un robot n'est pas dévoilé.
- **Ordres de direction** (`[1, jx, jy]`, centièmes) envoyés seulement quand la direction change, 9 par seconde au plus (`ENVOI_MS` de `50-partie.js`), sous la limite de débit du Duel.
- Écran « Jouer en ligne » : choix du mode (`data-act="trMode"`), puis « Partie rapide » (`data-tr="chercher"`), « Créer une partie privée » (`data-tr="creer"`) ou « Rejoindre avec un code » (`data-tr="rejoindre"`) ; bandeau de réseau `#reseau` avec les classes `hidden` et `cache`.
- Mesuré le 17 décembre 2026 (`tester-temps-reel.mjs jardin-des-couleurs`) : partie de 3 manches en 4 090 ticks (205 s) ; robot difficile contre facile 91 %, moyen contre facile 78 % ; `wrangler dev` à 4 joueurs : 2 000 ticks à 0, 150 et 400 ms de latence avec pertes, aucun écart ; navigateur : partie contre le robot en 15 s sans requête, hors ligne en 0,7 s, pair-à-pair, relais, coupures de 6 à 16 s, partie à 4 places lancée à 2.

**Comètes Rebondissantes** (`games/cometes-rebondissantes/`) suit le même contrat (mode caché `duel` en premier, 8 camps, tick de 50 ms, robots cachés jusqu'au bilan) :

- Robots à chaque tick (`periodeBot: 1`) : un bouclier doit suivre la comète d'assez près.
- Ordres : `[1, jx]` (bouclier, centièmes, envoyé seulement quand la direction change, même limite de 9 par seconde) et `[2]` (renvoi puissant).
- **Cartes** : les 8 arènes ; l'arène de la première manche est la carte, les deux suivantes sont tirées dans l'état.
- Mesuré le 17 décembre 2026 (`tester-temps-reel.mjs cometes-rebondissantes`) : partie de 3 manches en 4 090 ticks (205 s) ; robot difficile contre facile 98 %, moyen contre facile 93 % ; `wrangler dev` à 4 joueurs : 2 000 ticks à 0, 150 et 400 ms de latence avec pertes, aucun écart, reconnexion ; navigateur : partie contre le robot sans requête, hors ligne, pair-à-pair, relais forcé, coupures, partie à 4 places lancée à 2.

**Banquise en Miettes** (`games/banquise-en-miettes/`) suit le même contrat (mode caché `duel` en premier, 8 camps, tick de 50 ms, robots cachés jusqu'au bilan) :

- Robots à chaque tick (`periodeBot: 1`) : un pingouin doit freiner avant l'eau et sauter à temps.
- Ordres : `[1, jx, jy]` (direction dans le repère de la banquise, centièmes, tournée d'après le côté de la caméra par `ordreDirection` de `jeu/30-regles.js`, envoyée seulement quand elle change, même limite de 9 par seconde), `[2]` (saut) et `[3]` (glissade).
- **Cartes** : les 8 formes de banquise ; la forme de la première manche est la carte, les deux suivantes sont tirées dans l'état. La grille (9, 11 ou 13 glaçons de côté) suit le nombre de places.
- Mesuré le 17 décembre 2026 (`tester-temps-reel.mjs banquise-en-miettes`) : partie en ligne de 83 à 164 s ; robot difficile contre facile 95 %, moyen contre facile 88 % ; `wrangler dev` à 4 joueurs : parties finies à 0, 150 et 400 ms de latence avec pertes, aucun écart, robot pendant une coupure de 12,5 s puis reprise ; navigateur : partie contre le robot en 15 s sans requête, hors ligne en 0,7 s, pair-à-pair, relais forcé, coupures de 6 à 16 s, partie à 4 places lancée à 2.

## 25. Parties créées (Rencontre, 17 et 18 décembre 2026)

Cette section a été demandée pour la version 2 de Rotors Rivaux : « créer une partie et la rejoindre avec un code, ou sans code : le prochain qui arrive entre dans une salle d'attente, et le créateur lance la partie ».

Comme cela touche au serveur commun, le propriétaire a demandé, le 17 décembre 2026, une pull request à part, fusionnée avant celle du jeu. Ses choix du 18 décembre 2026 :
- en partie rapide, les difficultés se mélangent, comme avant, et le premier arrivé fixe celle des robots ;
- si le créateur s'en va, le joueur arrivé juste après lui devient le créateur.

Le moteur (`public/temps-reel/moteur.js`, `PROTOCOLE` 2) ne change pas. Il n'y a ni nouveau Durable Object, ni migration, et rien n'est écrit dans le stockage.

### Ce qui change pour les autres jeux en temps réel

**Rien, tant qu'un jeu ne crée pas de partie.** Aucun jeu publié ne le fait.

- **Partie rapide** : inchangée. La file est `<mode>`, ou `<mode>:<niveau>` pour un mode avec robots adverses. Ailleurs, les niveaux se mélangent, et le premier arrivé fixe celui des robots.
- **Salons par code** (Le Dernier Sas, Toboggan Turbo, Casse en Douce, Poussière d'Empire…) : mêmes règles qu'avant. N'importe quel membre lance la partie, un salon complet part aussitôt, et les refus restent `salon-inconnu` et `salon-pris`.
- **Annonce d'attente** : toujours `{ t: 'attente', n, max }`. Des champs s'y ajoutent seulement pour une partie créée.
- **Lanceur** : il n'ajoute `chef`, `ouvert` ou `rejoindre` à l'adresse que si le jeu les demande. Il ne fait suivre au jeu les champs en plus que s'ils sont valides, et un jeu qui ne les attend pas les ignore.
- **Mise en ligne** : le Worker se redéploie seul à la fusion (`multijoueur.yml`). Pendant les quelques minutes où le site et le Worker n'ont pas la même version, un ancien Worker ignore les nouveaux paramètres. Une partie créée devient alors un salon ordinaire, et « Rejoindre une partie » répond « aucune partie ouverte ». Rien ne tombe en panne.
- **Coût** : aucune requête ni durée facturée en plus. Une partie créée qui attend coûte autant qu'un salon.

### Partie créée

| Paramètre de `/tr/ws` | Sens |
| --- | --- |
| `salon=<code>&creer=1&chef=1` | créer une partie : son créateur seul la lance |
| `… &ouvert=1` | en plus : « Rejoindre une partie » la trouve sans code |
| `salon=<code>` | entrer avec le code, comme dans un salon |
| `salon=<n'importe quel code>&rejoindre=1` | entrer sans code dans la plus ancienne partie créée **ouverte** du jeu qui a une place ; le serveur remplace le code envoyé par le sien |

- **Choix du créateur** : ceux qui entrent, avec ou sans code, prennent le mode, le niveau et la carte du créateur, quels que soient les leurs (groupe `chef:<code>`).
- **Lancement** : seul le créateur lance, et un `lancer` d'un autre membre est ignoré.
  - La partie ne commence pas d'elle-même quand elle est complète ; un joueur de plus est alors refusé (`salon-inconnu`).
  - Au bout de 10 minutes (`salonMs` du moteur), l'appareil du créateur lance la partie avec ceux qui sont là, comme pour un salon.
- **Départ du créateur** (« annuler », connexion fermée ou en erreur) : le joueur arrivé juste après lui (le plus ancien qui attend encore) devient le créateur.
  - Il garde le mode, le niveau, la carte et l'ouverture de la partie.
  - Il reçoit `chef: 1` dans l'annonce d'attente, et lui seul peut lancer.
  - Rien ne change pour les autres, sinon le nombre de joueurs.
  - S'il ne reste personne, la partie disparaît.
- **Partie créée sans `ouvert`** : jamais proposée à « Rejoindre une partie ». S'il n'y a aucune partie ouverte, la réponse est `salon-inconnu`.
- **Annonce d'attente** d'une partie créée : `{ t: 'attente', n, max, mode, niveau, carte, code, ouvert }`, plus `chef: 1` chez son créateur seulement.
  - Le lanceur fait suivre au jeu `{ etat: 'attente', n, max, mode, niveau, salon, ouvert, chef }`.
  - Le moteur ne transmet au jeu que `n` et `max`. Un jeu qui veut le reste le lit dans le message du lanceur (`message`, `source === parent`), pendant l'attente seulement.
  - Celui qui est entré sans code apprend ainsi le code, par exemple pour rejouer ensemble. Celui qui prend la main l'apprend aussi, pour montrer « Lancer ».
- **Le code** n'est gardé que dans la connexion, le temps de l'attente, comme pour un salon.

### Messages ajoutés (protocole temps réel 2, inchangé)

| Sens | Message |
| --- | --- |
| client → Rencontre | paramètres `chef`, `ouvert`, `rejoindre` (avec `salon`) |
| Rencontre → client | `attente { n, max, mode, niveau, carte, code, ouvert[, chef] }` (partie créée seulement) |
| jeu → lanceur | `chercher { …, config: { …, salon, creer, chef, ouvert, rejoindre } }` |
| lanceur → jeu | `attente { n, max, mode, niveau, salon, ouvert, chef }` (partie créée seulement) |

### Contrôles

`testerPartiesCreees` de `scripts/tester-temps-reel.mjs` (Worker avec de faux Durable Objects) tourne sur le premier jeu qui a un mode à 3 vrais joueurs au moins. Il vérifie :
- une partie ouverte rejointe sans code et avec le code, dans le mode et le niveau du créateur, avec `chef: 1` chez le créateur seulement ;
- qu'un `lancer` d'un autre membre est ignoré, et que le créateur lance ;
- qu'une partie privée n'est jamais proposée sans code ;
- qu'une partie complète attend son créateur et refuse un joueur de plus ;
- qu'au départ du créateur, le joueur arrivé juste après lui prend la main, avec le même mode et le même niveau, et que lui seul la lance ;
- qu'une partie vidée n'est plus proposée ;
- qu'en partie rapide, les niveaux se mélangent et que le premier arrivé fixe celui des robots.

`node scripts/tester-temps-reel.mjs`, lancé sur tous les jeux en temps réel : résultat dans la pull request.

### Avec les pseudos (section 26)

Les pseudos changent aussi `annoncer` dans `rencontre.js` et la ligne du lanceur qui fait suivre l'attente au jeu. Les deux sont réunis dans le même message : voir la fin de la section 26.

## 26. Pseudos du profil dans les jeux en temps réel (Rencontre et lanceur, 18 décembre 2026)

Demandé avec Volcan Boum (`docs/cadrage-volcan-boum.md`, choix de Jérémy du 17 décembre 2026 : « pseudos du profil »), mis à part dans sa propre pull request, comme les autres changements du serveur commun. Le moteur recopié dans les jeux ne change pas (`PROTOCOLE` 2).

### Ce qui change pour les autres jeux en temps réel

**Rien, tant qu'un jeu ne demande pas les pseudos** (aucun jeu publié ne le fait) : le lanceur n'envoie le ticket que si la recherche contient `noms: 1`, et un groupe sans aucun pseudo reçoit exactement les messages d'avant. Pendant la mise en ligne, un ancien Worker ignore le message du ticket et un ancien lanceur ne l'envoie pas : pas de pseudos, rien de cassé.

### Fonctionnement

- Le jeu ajoute `noms: 1` à la configuration de sa recherche (`partie.chercher`).
- Le lanceur (`public/temps-reel/lanceur.js`) obtient le ticket signé du profil (`ticketMulti` de `public/profil.js`, passé par `play.js` ; Turnstile « multi » ; ticket gardé 20 minutes, il en vaut 30) et l'envoie sur la connexion de recherche (`{ t: 'profil', ticket }`), seulement vers `ADRESSE_MULTI`. Sans profil ou sans ticket, rien n'est envoyé.
- La Rencontre (`multijoueur/src/temps-reel/rencontre.js`) le vérifie (`verifierTicket` de `src/ticket.js`, secret `MULTI_SECRET` déjà posé : ticket de ce jeu, pas expiré). Elle garde `{ p: pseudo }` ou `{ u: numéro du pseudo par défaut }` dans la connexion le temps de l'attente (un second ticket est ignoré) et ne l'enregistre nulle part.
- Elle ajoute `noms` (un par joueur réuni, dans l'ordre d'arrivée) et `moi` (la place de ce joueur) au message `attente`, puis `noms` (un par camp, `null` pour un robot ou un joueur sans ticket) au message `trouve`. Taille permise : 800 caractères pour le message du ticket, 200 pour les autres.
- Le lanceur passe au jeu des textes (`{ u }` devient « Joueur <n> » dans la langue du site) : `{ etat: 'attente', n, max, noms, moi }` et `{ etat: 'trouve', …, noms }`. Le moteur les ignore ; le jeu les lit en écoutant lui-même les messages `jel-tr`, avec un repli « Joueur <n> ».
- Aucun texte libre ne circule entre joueurs. Politique de confidentialité (fr, en) : pseudo montré aux autres joueurs réunis.

### Contrôles (`tester-temps-reel.mjs`, sur tous les jeux en temps réel)

- `testerPseudos` (Worker avec de faux Durable Objects) : sans ticket, bon ticket, second ticket, ticket d'un autre jeu, expiré, mal signé ou trafiqué, pseudo par défaut, un nom par camp. Il passe sur le premier jeu d'affrontement, et sur le premier jeu d'affrontement dont le mode par défaut a plus de 2 places s'il en existe un.
- Un jeu d'affrontement dont le premier mode a plus de 2 places (`reunionLancee`) est réuni par « lancer », comme un jeu coopératif (la Rencontre le faisait déjà : section 16), dans les tests du Worker, de wrangler et du navigateur ; sans un tel jeu, ces tests sont sautés. Le test des modes du Worker essaie aussi un groupe complet de 8 et un relais à huit quand le jeu testé a un mode de 8 vrais joueurs (par exemple `node scripts/tester-temps-reel.mjs volcan-boum`).

### Avec les parties créées (section 25)

Les deux sont réunis dans la même annonce d'attente :
- une partie créée annonce `{ t: 'attente', n, max, mode, niveau, carte, code, ouvert }`, plus `chef: 1` chez son créateur seulement ;
- si le jeu demande les pseudos, `noms` et `moi` s'y ajoutent, et le lanceur fait suivre `{ etat: 'attente', n, max, mode, niveau, salon, ouvert, chef, noms, moi }` ;
- un groupe sans pseudo, hors d'une partie créée, reçoit toujours `{ t: 'attente', n, max }`.

## 27. Arène à 8 : Volcan Boum (17 décembre 2026)

**Volcan Boum** (`games/volcan-boum/`, cadrage : `docs/cadrage-volcan-boum.md`) est un jeu d'affrontement à 8 places, comme Rotors Rivaux, Tempête de cocos et Jardin des Couleurs (sections 22 à 24), et le premier dont le mode par défaut en a plus de 2 (les leurs commencent par un mode à 2 places). Le moteur recopié dans les jeux ne change pas (`PROTOCOLE` 2). C'est le premier jeu qui montre les pseudos du profil (section 26).

- **Places** : `camps: 8` ; deux modes « chacun pour soi », `ffa4` (mode par défaut, 4 places) et `ffa8` (8 places) ; robots aux places libres (`ctl` = niveau choisi). Le nombre de combattants vient de `config.camps` et il est gardé dans l'état (`n`) ; en solo, la configuration d'un niveau en donne de 2 à 8.
- **Mode par défaut à plus de 2 places** : deux joueurs réunis ne partent pas d'eux-mêmes ; l'un d'eux touche « Lancer avec n joueurs » (`#trLancer`), comme dans un jeu coopératif ; le groupe complet part seul. Personne n'entre une fois la partie lancée.
- **Tick de 50 ms**, délai d'entrée d'un tick ; ordres `[1, direction]` (16 directions, −1 pour s'arrêter) et `[2, x, y]` (point visé) ; ordres groupés en relais.
- **Match de 5 manches dans la même partie** : l'état garde les points ; 6 s de classement entre deux manches ; `fin()` après la cinquième (gagnant, ordre et rangs de tous les camps).
- **Pseudos** : le jeu ajoute `noms: 1` à sa recherche (section 26) et montre les pseudos reçus dans la salle d'attente, les vignettes, le classement entre deux manches et le podium ; repli « Joueur <n> », puis « Robot ». Une place tenue par un vrai joueur au départ garde son nom si un robot la reprend (`JEUX.humains`).
- **Contrôles** (`tester-temps-reel.mjs`) : ce jeu est le sujet des tests des salles à plus de 2 places (`reunionLancee`) : parcours d'un jeu coopératif (salle d'attente lancée à 2 et à 3, groupe complet, ordres groupés, départ d'un joueur, partie privée par code, test 8 du navigateur), groupe complet de 8 en relais, et test des pseudos (section 26).
- **Bandeau de réseau** : `#reseau` (caché par la classe `cache`), son texte dans `#reseauTexte` : le test 6 du navigateur (coupures) les lit, comme dans les autres jeux en temps réel.
- **Mesures** (17 décembre 2026) : 0,085 ms de calcul par tick à 8 (0,036 ms à 4) ; robots difficile contre facile 100 %, moyen contre facile 92 %, difficile contre moyen 75 % ; équité 18 sur 40 ; relais à 8 sans écart sur les 8 appareils et le serveur.

### Ce qui reste

- Essai sur de vrais téléphones à 4 puis à 8 (wifi et 4G) : en pair-à-pair, l'appareil du premier arrivé relaie les 7 autres.
- Comme les autres jeux en temps réel : les manches en ligne ne sont pas créditées au profil (seul le temps de jeu compte), personne n'entre dans une partie lancée, pas de bouton « Rejoindre » d'un ami.

## 28. Tir à la première personne à 8 : Arène du Vide (18 et 19 décembre 2026)

**Arène du Vide** (`games/arene-du-vide/`, cadrage : `docs/cadrage-arene-du-vide.md`) est le premier jeu du moteur où chaque appareil déplace son propre pilote sans attendre la simulation : un tir à la première personne ne supporte pas un tick de délai plus le trajet réseau entre le geste et l'image. Le moteur, le lanceur et le Worker ne changent pas ; `PROTOCOLE` reste le même.

- **Le joueur est maître de son corps** : l'appareil fait tourner la physique de la simulation (`outils.mouvoir`, une seule fonction pour l'appareil, la simulation et les robots) à chaque image et envoie sa position 10 fois par seconde (ordre `[1, x, y, z (cm), lacet, tangage (mrad), drapeaux, portail, vie, vx, vy, vz]`). La simulation vérifie la vraisemblance (34 m/s au plus, tremplins compris ; aucun mur traversé ; portail franchi par un compteur ; numéro de vie) et rogne. L'appareil se recale s'il reste plus de 0,35 s à plus de 0,5 m de la position acceptée.
- **Le tireur a raison** : l'ordre du rayon porte la cible, le point touché et le tick affiché par l'appareil ; la simulation garde les positions des 30 derniers ticks et juge le coup à ce tick (point à moins de 3 m du pilote, cadence, portée, cible vivante, sans bouclier d'apparition). La boule d'énergie est un objet de la simulation. Les coups sont réglés dans `pas()`, tous ensemble : deux éliminations simultanées sont possibles, l'ordre des camps ne donne aucun avantage. La triche (un appareil qui ment sur sa position ou ses coups dans ces limites) est acceptée par le propriétaire.
- **Tick de 50 ms**, délai d'entrée d'un tick (`reglages: { tickMs: 50, delaiEntree: 1 }`) : il ne retarde que ce que la simulation décide (coups, ramassages, robots), jamais le pilote du joueur ; les autres pilotes sont prolongés par leur vitesse (vrais joueurs) ou dessinés entre deux ticks (robots). En relais, les ordres groupés du lanceur gardent 20 messages par seconde et par joueur au plus (section 31).
- **17 modes** : `cps8` (mode par défaut, 8 places, lancé par « Lancer avec n joueurs ») et `cps4`, puis 2 contre 2, 4 contre 4, et 2, 3 ou 4 joueurs contre des robots (`robots` du mode), chacun en élimination, drapeau ou zones. Les équipes sont gardées dans l'état (`eq`) : changement d'équipe pendant les 10 premières secondes d'une partie entre amis, robots rééquilibrés ; le Worker ne s'en sert que pour compter.
- **Duel du robot de contrôle** : `{ ligne: 1, ctl: [a, b] }` sans mode donne un 1 contre 1 court sur une arène tirée de la graine, avec mort subite : jamais d'égalité.
- **Pseudos** : `noms: 1` dans la recherche (section 26) ; robots au pseudo inventé, révélés au bilan.
- **Mesures** (19 décembre 2026) : 0,10 ms de calcul par tick à 8 (0,14 ms au plus), instantané de 4 à 9 Ko ; robots difficile contre moyen 79 % ; équité 19 sur 40 ; relais à huit sans écart. Essai maison à 8 appareils relayés par `wrangler dev` avec le vrai code du client (`sources/arene-du-vide/outils/essai-reseau.mjs`, 19 décembre 2026, 0, 150 et 400 ms, gigue de 40 %) : aucun écart de hachage, aucune connexion fermée, 73 messages au plus par fenêtre de 10 s (limite 150) ; rayons visés qui touchent : 76 %, 67 % et 47 % (à 400 ms, le tick affiché a 22 ticks de retard, sous les 30 gardés ; les refus viennent surtout d'un tireur ou d'une cible déjà éliminés entre-temps) ; ordres BOUGER refusés seulement autour d'une réapparition.
- **Contrôles** : `tester-temps-reel.mjs arene-du-vide` (complet, `--wrangler`, `--navigateur`) et `scripts/tester-arene-du-vide.mjs` (registre `scripts/tests-jeux.json`). Par l'ordre alphabétique, quand le testeur contrôle tous les jeux, Arène du Vide devient le sujet des tests du Worker (premier jeu d'affrontement), de la salle d'attente lancée par « Lancer » et du groupe de 8 (rôle tenu jusque-là par Volcan Boum, section 27), des pseudos et des parties créées ; lancé seul (`tester-temps-reel.mjs volcan-boum`), Volcan Boum reste contrôlé de la même façon.
- **Version 2** (23 décembre 2026, `docs/cadrage-arene-du-vide.md`, section 8) : la simulation ne change pas, le jeu seul. Position envoyée 20 fois par seconde (une par tick) ; en relais, une position par message depuis la section 31 (par deux avant). Autres pilotes dessinés sans retard : cible prolongée par la vitesse plus un écart qui s'efface en 80 ms.
- **Version 3** (23 et 24 décembre 2026, `docs/cadrage-arene-du-vide.md`, section 9) : **la simulation change** (21 arènes déclarées comme cartes, ascenseurs, portes automatiques et zones dangereuses dans l'état, parties de 3 minutes) ; son empreinte entre dans la version du Worker, qui se redéploie à la fusion, et un appareil resté en version 2 est refusé (« Simulation différente ») et joue contre des robots jusqu'à ce qu'il relise le jeu. Moteur, lanceur et Worker inchangés. Une règle impossible sur l'arène demandée (drapeau sans deux bases, zones sans zones) : la simulation prend une arène qui l'a, tirée de la graine de la partie, donc la même sur tous les appareils ; la Rencontre groupe toujours par la carte demandée. La carte des robots est bâtie une fois par arène et par appareil : par morceaux dans les menus (3 ms par image, arènes choisies d'abord), sinon d'un coup au début du match, pendant le compte à rebours (0,2 à 2,4 s sur le PC du propriétaire, plusieurs fois plus sur un téléphone, ticks manqués rattrapés) ; c'est la même carte dans les deux cas. Le Duel la bâtit aussi, d'un coup, au début d'une partie relayée, loin de la limite de 30 s de calcul par message. Mesures : 0,07 à 0,26 ms de calcul par tick, instantané de 4 à 9 Ko, robots difficile contre moyen 79 %, équité 19 sur 40.

### Ce qui reste

- Essai sur de vrais téléphones à 8 (wifi et 4G) : réactivité ressentie, recalages visibles, un lien direct qui échoue fait passer tout le match par le relais (coût en durée de Durable Object).
- Comme les autres jeux en temps réel : manches en ligne non créditées au profil, personne n'entre dans une partie lancée, pas de bouton « Rejoindre » d'un ami.

## 29. Jeux de fête, version 6 : pseudos et 1 contre 1 (20 décembre 2026)

Base des six nouveaux jeux de fête (`docs/cadrage-jeux-de-fete.md`, section 11). Le moteur recopié dans les jeux, le lanceur et le Worker ne changent pas (`PROTOCOLE` 2).

- **Pseudos** : un jeu de fête qui met `F.regles.pseudos = true` ajoute `noms: 1` à sa recherche (section 26) et lit `noms` et `moi` dans les messages `jel-tr` (`sources/fete-commun/jeu/52-noms.js`) : sièges du salon, étiquettes au-dessus des personnages, bilan. Les pseudos sont aussi écrits dans l'écran « Choisis ton équipe » (`jeu/55-equipes.js`). Les trois premiers jeux de fête les demandent depuis leur version 7 (pull request à part, `docs/cadrage-jeux-de-fete.md`, section 11.4).
- **Robots déguisés** : chacun porte un prénom inventé tiré de la graine de la partie (le même sur tous les appareils, jamais celui d'un vrai joueur réuni) ; un sur cinq environ s'appelle « Joueur <nombre> », écrit comme le lanceur écrit le pseudo par défaut (`Intl.NumberFormat` de la langue). Ils ne sont dévoilés qu'au bilan.
- **1 contre 1 proposé** : `duel` reste le premier mode de chaque simulation, donc le mode par défaut du moteur et du Worker (section 24) ; un jeu qui le met dans `MODES_MENU` le propose aussi dans ses menus.
- **Partie privée** : les jeux de fête font régler le salon (mode, robots) avant de l'ouvrir ; le bouton qui l'ouvre porte `data-tr="ouvrir"`, que le test 9 de `tester-temps-reel.mjs` touche après « Créer une partie privée » s'il existe (sans ce bouton, il attend le code comme avant).
- **Contrôles** : quand le testeur contrôle tous les jeux, le premier jeu d'affrontement par ordre alphabétique est le sujet des tests du Worker. À son arrivée, Alerte Virus (`alerte-virus`) prend cette place à Arène du Vide (section 28) ; son contrat est celui des autres jeux de fête (duel en premier, 8 camps, tick de 50 ms).

## 30. Dix jeux de fête de plus (21 décembre 2026)

Second lot de jeux de fête (`docs/cadrage-jeux-de-fete.md`, sections 18 à 28) : Cristaux à la Chaîne, Cache-Cache Laser, Minuit Pile, Coups de Tonnerre, Robots en Kit, Grand Prix des Lucioles, Pyramide Mouvante, Faux Pas en Direct, Pare-Chocs et Confettis, Passerelles de Verre. Rien ne change dans le moteur recopié dans les jeux, le lanceur, la Rencontre, le Duel ni le Worker (`PROTOCOLE` 2) ; le contrat est celui des six jeux de la section 29 (duel en premier mode, 8 camps, tick de 50 ms, pseudos, partie privée avec `data-tr="ouvrir"`).

- **Worker** : dix simulations de plus dans `multijoueur/src/jeux.js`. Taille mesurée par `wrangler deploy --dry-run` : 2 941 Kio, 699 Kio compressés (2 452 et 578 Kio avant le lot), soit environ 49 Kio de plus par jeu.
- **Sujet des tests du Worker** : Alerte Virus reste le premier jeu d'affrontement par ordre alphabétique ; les dix nouveaux identifiants viennent après lui.
- **Vision limitée de Cache-Cache Laser** : chaque appareil fait tourner toute la partie (« lockstep ») et cache seulement à l'affichage les adversaires que son équipe ne voit pas, comme les rôles de « Qui a jeté le sort ? » (section 21). Quelqu'un qui ouvre les outils du navigateur peut tout voir ; l'éviter demanderait un serveur qui ne transmet à chacun que ce qu'il voit (limite acceptée par le propriétaire).
- **« Un appui, un pas »** (Faux Pas en Direct, Passerelles de Verre) : l'enveloppe rappelle une direction tenue toutes les 400 ms ; ces deux jeux envoient eux-mêmes un ordre de pas à chaque nouvel appui, et la simulation fait un pas par ordre. Une touche tenue ne fait jamais un second pas.
- **Entrée dans une partie** : le test 2 de `tester-temps-reel.mjs --navigateur` (partie contre le robot moins de 16 s après le début d'une recherche de 15 s) laisse environ une seconde pour entrer dans la partie. Un jeu qui bâtit tous les décors de ses manches à l'entrée le dépasse : les décors des manches suivantes se bâtissent pendant l'entracte (cadrage des jeux de fête, section 18.4).
- **Contrôles** : `tester-temps-reel.mjs` sur les 34 jeux en temps réel, puis `--wrangler` et `--navigateur` (test 9 compris) pour chacun des dix jeux.

## 31. Relais plus réactif : départ immédiat, puis 50 ms (23 décembre 2026)

Demande du propriétaire, notée « pour plus tard » dans la version 2 d'Arène du Vide. En relais, le lanceur gardait chaque ordre d'un jeu d'action 100 ms avant de l'envoyer, même un ordre isolé (section 17, « ordres groupés »). Choix du propriétaire : départ immédiat, puis un envoi toutes les 50 ms au plus ; aucune limite de requêtes ajoutée au Budget.

**Jeux concernés** : ceux dont le tick est de moins de 100 ms (29 sur 36 à cette date), quand la partie passe par le relais. Rien ne change en pair-à-pair, ni pour les 7 jeux au tick de 100 ms (Serpentin, Nova Dominion, Petites Planètes, Poussière d'Empire, Bataille des Cellules, Sardines contre Requin, Qui a jeté le sort ?), dont les ordres partent un par un sans attendre. Aucun fichier de jeu, ni le moteur recopié dans les jeux, ni la Rencontre, ni le Budget ne changent (`PROTOCOLE` 2).

- **Règle** (`creerLot`, exportée par `public/temps-reel/lanceur.js`) : si le dernier envoi est assez ancien, l'ordre part au bout de 5 ms (`LOT_GROUPE_MS`, pour que deux ordres de la même image, une position puis un tir, partent ensemble) ; sinon il attend seulement le temps qui reste. Un lot trop gros est coupé comme avant (`LOT_MAX`, `LOT_ORDRES`).
- **Rythme annoncé par le serveur** : `lotMs: 50` dans le message `bienvenue` du Duel (`LOT_MS`), borné par le lanceur entre 50 et 100. Sans cette annonce, 100 ms. Le site est en ligne en quelques minutes, le Worker seulement après ses tests : pendant ce temps, un nouveau lanceur garde l'ancien rythme avec l'ancien serveur, et ne dépasse jamais son ancienne limite de débit.
- **Limite de débit du Duel** (`DEBIT_MAX`) : 320 messages par joueur en 10 s au lieu de 150. Un joueur qui agit sans arrêt en envoie 200, plus les hachages, plus ceux gardés pendant une coupure de 3 s, qui arrivent d'un coup. À 50 ms, l'ancienne limite aurait déconnecté les joueurs d'Arène du Vide.
- **Pour changer le rythme** : `LOT_MS` du Duel, avec `DEBIT_MAX` dans le même sens ; le lanceur suit sans modification entre 50 et 100 ms.

**Mesures** (horloge simulée, vrai code du Duel, du cadenceur et du lanceur, 8 joueurs relayés, gigue comprise) : délai médian entre le geste et l'arrivée de l'ordre dans la simulation de son auteur, avant et après.

| Aller simple du réseau | Jeu de fête, action isolée | Arène du Vide, tir | Arène du Vide, position |
| --- | --- | --- | --- |
| 0 ms | 173 → 81 ms | 129 → 95 ms | 148 → 82 ms |
| 50 ms | 294 → 200 ms | 254 → 217 ms | 268 → 202 ms |
| 150 ms | 531 → 437 ms | 493 → 457 ms | 507 → 442 ms |

- Le gain est constant (environ 95 ms pour une action isolée, 35 à 65 ms pour un joueur qui agit sans arrêt) : le trajet Internet, le tick de 50 ms et le délai d'entrée ne changent pas.
- Dans un vrai navigateur (Edge, deux pages, relais forcé, `wrangler dev`, Rotors Rivaux), entre l'ordre donné par le jeu et son envoi : 7,6 ms au lieu de 110,6 pour un ordre isolé, 25,9 ms au lieu de 53,8 en continu (médianes) ; Jardin des Couleurs 7,8 ms, Le Dernier Sas 11,3 ms, Arène du Vide 34,6 ms (elle envoie déjà sa position toutes les 50 ms).
- Au plus 196 messages en 10 s, 245 avec des coupures de 3 s ; aucune connexion fermée, aucun ordre perdu ni dans le désordre.
- Ancien lanceur gardé par un appareil et nouveau serveur : comme avant. Nouveau lanceur et ancien serveur : l'action isolée gagne déjà ses 92 ms, 133 messages au plus en 10 s (limite 150).

**Contrôles** : `testerLots` (fausse horloge : ordre isolé, ordres continus pendant 10 s, annonce absente ou hors bornes, gros lots) et `testerDebit` (rythme annoncé accepté pendant 10 s avec une coupure, déconnexion bien au-delà) dans `scripts/tester-temps-reel.mjs`. « Contrôle des jeux » n'ouvre que Serpentin dans le navigateur, qui n'utilise pas les ordres groupés : après un changement du regroupement, lancer aussi `--navigateur` sur un jeu au tick de 50 ms (`jardin-des-couleurs`, `arene-du-vide`). Sur une machine occupée à 100 %, ce test dépasse ses délais d'attente et une connexion reprise lui fait dire « états différents (null / null) » (aucun hachage à comparer) : le relancer au calme avant de conclure.

**Coût** : jusqu'à deux fois plus de messages reçus pour un joueur qui agit sans arrêt, durée facturée inchangée (`docs/couts-temps-reel.md`, section 1).

**Reste (propriétaire)** : essai sur deux téléphones, l'un en wifi et l'autre en 4G.
