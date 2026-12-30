# Cadrage fidélisation et profil joueur

Objectif : inciter les joueurs à revenir régulièrement sur le site, sans compte ni authentification, sans code de suivi dans les jeux (sauf un seul message de fin).

## 0\. Consignes pour Claude Code

* Contexte technique : site statique sur Cloudflare Pages (dépôt Jamesmax27/Jeux-en-ligne), base D1 déjà en place (votes, durées de session), Turnstile déjà intégré pour les votes, jeux multijoueurs sur Cloudflare Worker + Durable Objects, boucle de nuit (agents d'idéation, génération, vérification) qui ajoute des jeux HTML.
* Objectif : implémenter l'ensemble de ce document en une seule passe, sans poser de questions intermédiaires.
* Points ouverts et valeurs à définir (section 12) : les trancher soi-même avec un choix raisonnable, ne pas bloquer dessus.
* Toutes les valeurs réglables (points par minute, bonus, seuils de niveaux, paliers, plafonds, limites anti-robots, durées minimales, règle du jour manqué, fuseau horaire, mode de calcul des classements) sont regroupées dans un seul fichier de configuration, commenté ligne par ligne, modifiable sans toucher au reste du code.
* À la fin, fournir un compte rendu listant chaque point ouvert et le choix retenu, les tables créées ou modifiées, le format exact du message de fin de jeu, et la liste des jeux existants mis à jour.
* Ne pas modifier le comportement des fonctionnalités existantes (votes, catalogue, boucle de nuit) au-delà de ce qui est demandé ici.
* Livrer des tests pour la logique serveur (validation du code de sauvegarde, calcul d'expérience, anti-triche multijoueur, contrôle des étoiles).
* Conserver ce document dans le dépôt, sous docs/cadrage-fidelisation.md, et le garder comme référence pour toutes les évolutions futures du profil joueur ; le mettre à jour si un choix d'implémentation s'écarte de ce qui est écrit ici.

## 1\. Principes

* Aucune authentification, aucune donnée personnelle collectée.
* Un identifiant anonyme aléatoire est créé dès la première visite et envoyé à la base Cloudflare, avec un pseudo par défaut (par exemple "Joueur" suivi d'un nombre aléatoire).
* La base Cloudflare (D1) est la source de vérité pour tout ce qui apparaît dans le profil ou le classement : identifiant, pseudo, avatar, expérience, niveau, badges, jeux joués et terminés, étoiles par jeu, série de jours consécutifs, date de dernière visite.
* Le navigateur (localStorage) sert de cache : copie de ces données pour l'affichage immédiat, plus le compteur de temps en cours et les réglages d'interface, qui restent uniquement en local.
* Synchronisation vers la base aux moments clés : fin de jeu, passage de niveau, toutes les cinq minutes de jeu, et à la fermeture de la page.
* Conséquence acceptée : ce qui reste uniquement en cache est perdu lors d'un changement d'appareil ; le code de sauvegarde ne restaure que ce qui est en base. Depuis novembre 2026, la sauvegarde de chaque jeu (« Continuer ») est aussi en base et suit d'un appareil à l'autre (section 14.13), sauf les très grands mondes (Terres Cubiques : export de fichier).
* La logique d'expérience reste dans le site, autour du jeu (cadre d'affichage), pas dans les jeux.
* Les défis du jour sont volontairement mis de côté : à réfléchir plus tard.

## 2\. Pastille de profil

* Petite pastille en coin d'écran, visible sur tout le site, qui affiche l'avatar et le niveau.
* Un clic ouvre la page de profil.

## 3\. Code de sauvegarde (changement d'appareil)

* Depuis le profil, le joueur peut afficher et copier son code de sauvegarde, puis le saisir sur un autre appareil pour retrouver sa progression.
* Format : 4 mots simples tirés d'une liste d'environ 2 000 mots, séparés par des tirets (exemple : chat-lune-fusée-pomme). Facile à lire, dicter et recopier, sans confusion entre 0 et O.
* Environ 16 000 milliards de combinaisons, plus une petite clé de contrôle qui détecte les fautes de frappe.
* Le code ne contient pas la progression : il sert uniquement de clé. La progression (niveau, expérience, jeux joués, jeux terminés, badges, avatar) est stockée de façon anonyme dans la base de données Cloudflare déjà en place, et retrouvée via ce code.
* Codes tirés avec un générateur aléatoire sécurisé, jamais construits à partir du pseudo ou d'un compteur.
* Limite acceptée : quelqu'un qui partage son code donne accès à sa progression ; impact faible car aucune donnée personnelle.

### Protection contre les robots et la force brute

* Réutiliser Turnstile (déjà en place pour les votes) : le contrôle anti-robot doit être passé pour valider un code saisi.
* Limiter les essais ratés par adresse (par exemple 5 par heure), avec un blocage temporaire de plus en plus long si les échecs continuent.
* Limiter la création de nouveaux codes par adresse, pour éviter qu'un robot remplisse la base.
* Les valeurs exactes des limites sont à régler à l'implémentation.

## 4\. Expérience, niveaux et déblocages

* Expérience commune à tout le site (pas propre à chaque jeu).
* Sources d'expérience : temps passé sur le site (mesuré par le site) et bonus de complétion d'un jeu.
* Niveaux progressifs : les premiers sont rapides et faciles (les cinq premiers atteignables en une session), puis de plus en plus longs, avec des paliers qui demandent de revenir sur plusieurs jours.
* Déblocages proposés (à affiner) :

  * Avatars et accessoires pour la pastille de profil.
  * Jeux bonus ou modes difficiles réservés aux niveaux élevés.
  * Badges de collection : un par jeu terminé, et des badges rares pour des exploits.

## 5\. Message "jeu terminé"

* Chaque jeu envoie un seul message standard au site, uniquement quand tout le jeu est terminé (par exemple les 20 niveaux sur 20).
* Aucun autre code de suivi dans les jeux : le temps passé est mesuré par le site.
* Le message contient aussi les étoiles obtenues et les étoiles possibles (voir section 11). Une seule ligne à ajouter en fin de jeu ; l'agent de génération de nuit l'inclut automatiquement dans les nouveaux jeux.
* Le site attribue alors un badge de complétion et un bonus d'expérience.
* Rejouer un jeu déjà terminé ne redonne pas le bonus.
* Les jeux existants devront être mis à jour pour envoyer ce message.

## 6\. Page de profil

* Liste des jeux auxquels le joueur a déjà joué, avec pour chacun : statut terminé ou non, badge de complétion, temps passé, bouton pour rejouer.
* Tri : derniers jeux joués en premier.
* Accès au code de sauvegarde, avatar, niveau et badges.

## 7\. Check vert "terminé"

* Petit check vert sur la vignette de chaque jeu terminé, à la fois dans le catalogue et dans la page de profil.
* Le catalogue lit la liste des jeux terminés dans le navigateur ; elle suit le joueur grâce au code de sauvegarde.

## 8\. Multijoueur : progression et classement

### Expérience multijoueur

* Même expérience commune que pour le reste du site : une partie multijoueur terminée rapporte de l'expérience.
* Un seul envoi de données, à la fin de la partie (pas à chaque action, élimination ou bot battu).
* Le message de fin contient : le jeu, le résultat, le nombre de vrais joueurs présents, la durée.
* Barème : une victoire contre de vrais joueurs rapporte plus qu'une victoire contre des bots ; jouer sans gagner rapporte un petit bonus de participation.
* Plafond d'expérience multijoueur par jour, pour éviter de relancer des parties vides contre des bots en boucle.
* Badges propres au multijoueur : paliers de victoires à 1, 3, 5 et 10 victoires ; paliers de parties jouées (victoire ou non) à 1, 10 et 50 parties ; première victoire contre un bot ; série de victoires. Les victoires contre de vrais joueurs comptent dans des badges distincts et valent plus que celles contre des bots. Paliers à ajuster.

### Anti-triche

* En multijoueur, c'est le serveur Cloudflare qui valide et enregistre le résultat, jamais le navigateur du joueur.
* Chaque partie a un identifiant unique créé par le serveur ; un résultat n'est enregistré qu'une seule fois par partie et par joueur (bloque les renvois multiples).
* Le serveur vérifie la présence réelle du joueur : durée minimale et minimum d'actions ; les parties trop courtes sont ignorées.
* Plafonds d'expérience quotidiens et Turnstile à l'entrée d'une partie.
* Jeux solo : le message "jeu terminé" vient du navigateur et peut être falsifié par un tricheur motivé. Limitation par durée minimale et plafond quotidien, sans empêcher totalement ; risque jugé faible car l'enjeu est un badge.

### Classement

* Aucun ajout sur la page principale (déjà chargée) : le classement est une page à part.
* Accès depuis la pastille de profil, via un petit menu à deux entrées : "Mon profil" et "Classement".
* Deux sélecteurs en haut : périmètre (classement général du site, ou classement d'un jeu multijoueur) et période (semaine ou mois).
* Affichage du top 100 : pseudo, avatar, niveau.
* Un joueur en dehors du top 100 voit sa propre position ; en cliquant dessus, il peut consulter le top 100.
* Rappel de rang dans la page de profil (par exemple "42e cette semaine"), avec lien vers le classement complet.
* Remise à zéro périodique (semaine ou mois) ; idée de rangs par jeu (bronze, argent, or) à confirmer.

### Pseudos

* Pseudo par défaut attribué à la création du profil ("Joueur" suivi d'un nombre aléatoire), modifiable depuis la page de profil.
* Le nouveau pseudo est vérifié côté serveur avant acceptation : unicité dans la base, et filtre de mots interdits (public d'enfants).
* Contrôle à la saisie et sur le serveur, pas seulement dans le navigateur.
* À régler : listes de mots interdits en plusieurs langues (public international), gestion des contournements (chiffres, accents, espaces), possibilité de signaler un pseudo.

## 9\. Retour quotidien et jours consécutifs

* Le site détecte qu'un joueur est revenu d'un jour à l'autre grâce à la date de dernière visite stockée avec sa progression (navigateur, et base via le code de sauvegarde).
* La page de profil affiche la série en cours : nombre de jours consécutifs et record personnel.
* Le joueur gagne des récompenses en fonction des jours consécutifs : bonus d'expérience qui grandit avec la série, et paliers de badges ou de déblocages (par exemple 3, 7, 14 et 30 jours).
* Message de bienvenue au retour : ce qui a été gagné et ce qui est nouveau depuis la dernière visite.
* Un bloc "nouveautés" met en avant les jeux ajoutés par la boucle de nuit.
* Règles à définir : ce qui arrive quand un jour est manqué (remise à zéro, ou tolérance d'un jour), et le fuseau horaire utilisé pour définir un jour.

## 10\. Indicateurs de fidélisation

* Objectif : savoir quelles mécaniques font réellement revenir les joueurs.
* Les indicateurs alimentent la base statistique déjà en place (votes et durée de session), pour être corrélés avec les données existantes.
* Taux de retour à 1 jour, 7 jours et 30 jours.
* Longueur des séries de jours consécutifs.
* Niveau moyen et répartition des joueurs par niveau.
* Nombre de jeux terminés par joueur.
* Utilisation du code de sauvegarde (créations et restaurations).
* Pour le multijoueur : parties jouées, part de parties contre des bots, présence dans le classement.
* Données anonymes, rattachées à l'identifiant aléatoire du joueur, sans donnée personnelle.
* À définir : comment les indicateurs sont croisés avec la base existante, et à quelle fréquence ils sont mis à jour.

## 11\. Étoiles

* Beaucoup de jeux donnent 1, 2 ou 3 étoiles à la fin de chaque niveau ou partie. Le site remonte le total d'étoiles gagnées par jeu.
* Le message "jeu terminé" (section 5) transporte deux nombres en plus : les étoiles obtenues et les étoiles possibles dans ce jeu (par exemple 45 sur 60). Toujours un seul envoi par jeu, à la fin.
* Pour chaque jeu, le site garde le meilleur résultat : si le joueur rejoue pour s'améliorer, le total est remplacé par le meilleur score, sans cumul.
* Page de profil : un total général en haut, "étoiles gagnées / étoiles possibles" sur l'ensemble des jeux terminés (par exemple 45 / 60), avec une barre de progression qui se remplit.
* Chaque jeu de la liste du profil affiche aussi ses propres étoiles (par exemple 18 / 60).
* Le total d'étoiles peut alimenter un classement à part (section 8) et donner de l'expérience.
* Les jeux sans système d'étoiles n'envoient rien et ne comptent pas dans le total.
* Contrôle de cohérence côté serveur : le nombre d'étoiles obtenues ne peut pas dépasser le nombre possible.
* À définir : barème d'expérience par étoile, mode de calcul du classement (étoiles brutes ou pourcentage), jeux existants à mettre à jour pour envoyer les étoiles.

### Jeux futurs et ajout manuel

* Jeux générés par la boucle de nuit : la consigne donnée à l'agent de génération impose d'intégrer le système d'étoiles (1 à 3 par niveau ou partie) et d'envoyer le message de fin avec étoiles obtenues et possibles. L'agent de vérification contrôle sa présence avant la fusion.
* Ajout manuel d'un jeu : le formulaire ou la procédure d'ajout prend en compte les étoiles, avec un champ pour le nombre d'étoiles possibles et une vérification que le jeu envoie bien le message de fin.
* Jeux sans étoiles : cas accepté, ils n'envoient rien et ne comptent pas dans le total.
* À vérifier : si les jeux déjà en ligne ou en cours de génération intègrent déjà les étoiles, et lesquels doivent être mis à jour.

## 12\. Points ouverts

* Défis du jour : à réfléchir plus tard.
* Détail des déblocages par niveau (avatars, jeux bonus, badges rares).
* Courbe d'expérience exacte (points par minute, bonus de complétion, seuils de niveaux).
* Réglage précis des limites anti-robots (nombre d'essais, durée de blocage).
* Adaptation des jeux déjà en ligne pour le message "jeu terminé".
* Multijoueur : valeurs exactes du barème d'expérience, du plafond quotidien, de la durée minimale et du minimum d'actions.
* Classement : choix semaine ou mois, rangs bronze/argent/or, durée de conservation des anciens classements.
* Pseudos : choix et maintenance de la liste de mots interdits.
* Jours consécutifs : règle en cas de jour manqué, fuseau horaire, valeur des récompenses par palier.
* Indicateurs : liaison exacte avec la base statistique existante et fréquence de mise à jour.
* Étoiles : barème d'expérience par étoile, classement en étoiles brutes ou en pourcentage ; vérifier quels jeux existants intègrent déjà les étoiles et les mettre à jour ; mise à jour des consignes de la boucle de nuit et du formulaire d'ajout manuel.
* Format exact du message de fin de jeu et mécanisme de transmission entre le jeu (dans son cadre) et le site : à concevoir, en une seule ligne ajoutable à n'importe quel jeu HTML.
* Multijoueur : comment le serveur relie une partie à l'identifiant anonyme du joueur (transmis à l'entrée de la partie) pour créditer le bon profil.
* Nom et structure des nouvelles tables de la base D1.

## 13\. Découpage proposé en étapes

Ordre proposé, à ajuster. Les jeux multijoueurs sont déjà en cours de déploiement : l'étape 4 ne concerne que la gestion du profil côté multijoueur.

1. Pastille de profil, expérience commune, niveaux, temps passé, message "jeu terminé", badge de complétion, total d'étoiles dans le profil et check vert dans le catalogue et le profil.
2. Code de sauvegarde (4 mots, stockage anonyme dans la base Cloudflare) avec protection anti-robots : Turnstile, limites d'essais, limite de création de codes.
3. Jours consécutifs et récompenses, message de bienvenue, bloc nouveautés, indicateurs de fidélisation reliés à la base statistique.
4. Profil côté multijoueur : message de fin de partie envoyé par le serveur, expérience et badges multijoueur, anti-triche, pseudos filtrés, classement top 100.


## 14. Implémentation et choix retenus (30 octobre 2026)

Document de référence pour toute évolution du profil joueur : le garder à jour si un choix change. **Toutes les valeurs réglables sont dans `public/profil-reglages.js`** (un seul fichier, commenté ligne par ligne, lu par le site, le serveur, le Worker multijoueur et les tests).

### 14.1 Points ouverts tranchés (section 12)

| Point ouvert | Choix retenu |
| --- | --- |
| Défis du jour | Mis de côté, comme demandé (rien n'est construit). |
| Courbe d'expérience | 10 XP par minute de jeu (jeu visible dans le lanceur), sans limite par jour depuis le 30 décembre 2026 (60 minutes par jour avant : section 14.17). Niveaux : 0, 20, 50, 100, 160 XP pour les niveaux 1 à 5 (les 5 premiers en une séance d'environ 16 min), puis chaque niveau demande 30 XP de plus que le précédent (6e : 250, 7e : 370…, 20e : 5 110), 100 niveaux au plus. |
| Bonus de complétion, étoiles | 100 XP la première fois qu'un jeu est terminé (jamais redonné), 5 XP par étoile gagnée en plus du meilleur résultat déjà enregistré ; 10 premières fins acceptées par jour, les suivantes attendent le lendemain ; 60 s de jeu au moins sur le jeu avant d'accepter « terminé ». |
| Déblocages | 65 avatars dessinés (section 14.8) : 6 au départ, puis un nouveau presque à chaque niveau jusqu'au 20 et de plus en plus espacés jusqu'au 100, et 6 liés à des badges (série de 7 et 30 jours, « sans faute », 10 jeux terminés, première victoire en ligne, 5 victoires contre de vrais joueurs) ; 13 cadres d'avatar (bronze niv. 5, argent 15, or 30, braise 40, éclair 50, diamant 60, plasma 70, nébuleuse 80, supernova 90, cosmique 100, arc-en-ciel avec la série de 14 jours, étoilé avec 500 étoiles) ; 8 rangs avec leur aura (section 14.8). **Jeux bonus et modes difficiles réservés aux niveaux élevés : pas construits** (aucun jeu bonus n'existe encore ; à ajouter avec le premier, par exemple un champ `niveau_requis` dans `game.json` vérifié par le lanceur). |
| Badges | Un badge par jeu terminé (affiché dans « Mes jeux »), plus 30 badges rares : jeux terminés (1, 5, 10, 25, 50, 100), étoiles (50, 200, 500, 1 000, « sans faute » = toutes les étoiles d'un jeu), séries (3, 7, 14, 30 jours), niveaux (10, 25, 50), multijoueur (manches jouées 1, 10, 50 ; victoires 1, 3, 5, 10 ; victoires contre de vrais joueurs 1, 3, 5, 10 ; première victoire contre des robots ; 3 victoires d'affilée). |
| Limites anti-robots | Code de sauvegarde : Turnstile à chaque essai, 5 essais ratés par heure et par adresse, puis blocages de 1 h, 4 h, 24 h, 7 jours (remis à zéro après 7 jours sans échec). 10 codes créés par adresse et par jour, 60 profils créés par adresse et par jour (une école partage souvent une adresse), 10 changements de pseudo. « Adresse » = empreinte de l'adresse IP (/64 en IPv6) avec `IP_SALT`, jamais l'adresse. |
| Message « jeu terminé » des jeux existants | Les 101 jeux ont été mis à jour (section 14.4). |
| Multijoueur : barème | Victoire avec au moins un autre vrai joueur : 60 XP ; victoire contre des robots seulement : 20 XP ; manche jouée sans gagner : 5 XP ; 300 XP multijoueur au plus par jour ; manche de moins de 45 s ou avec moins de 3 coups joués soi-même : ignorée. |
| Classement | Semaine (depuis le lundi, UTC) et mois (depuis le 1er), au choix en haut de la page, remis à zéro au début de chaque période ; périmètres : général (XP de la période), étoiles (étoiles gagnées sur la période, en nombre brut et non en pourcentage), et un par jeu multijoueur (XP de ses manches en ligne). Rangs or, argent, bronze : les 3 premiers de chaque classement (médailles). Profils de niveau 1 absents (robots). Gains par jour gardés 13 mois ; les 3 premiers du classement général de chaque semaine et de chaque mois terminés sont gardés pour toujours (historique des podiums, trophées, badges : section 14.9). |
| Pseudos | 3 à 16 lettres, chiffres, espaces, tirets ou soulignés ; pas plus de 4 chiffres d'affilée ; unique (sans tenir compte des majuscules, accents, espaces et tirets) ; formes « Joueur1234 », « Player12 »… réservées ; liste de mots interdits en 5 langues (`functions/_pseudos-interdits.js` : racines interdites partout, mots courts interdits seulement en mot entier, noms réservés ; normalisation des accents, chiffres et symboles de contournement, lettres répétées, lettres isolées recollées). Signalement depuis le classement (niveau 3 au moins) : 3 joueurs différents → le pseudo redevient « Joueur <nombre> ». Le pseudo par défaut est traduit (« Player 4821 », « Jugador 4821 »…). |
| Jours consécutifs | Jour = celui de l'appareil du joueur (son fuseau) ; le serveur refuse un jour à plus d'un jour de la date UTC ou antérieur au dernier jour noté. Un jour manqué est toléré (la série continue, le jour manqué ne compte pas) ; au-delà, nouvelle série. Bonus du retour : 10 XP × jours de la série (70 au plus), +50 XP aux paliers 3, 7, 14 et 30 jours (badge à chaque palier). |
| Indicateurs | Calculés chaque jour par `/api/stats-jour` (même tâche planifiée que les statistiques des jeux, 06:37 UTC), table `fidelisation_jour` dans la même base D1, mêmes jours UTC que `game_stats_daily` (on les rapproche par la date) ; onglet « Stats » de `/idees`, bloc « Fidélisation ». Retour à 1 jour = profils créés la veille revenus ce jour ; retour à 7 (30) jours = profils créés 7 (30) jours plus tôt revenus au moins une fois depuis. |
| Format du message de fin | `if (window.FMG) window.FMG.reportComplete({ stars: <obtenues>, maxStars: <possibles> });` (jeu sans étoiles : `reportComplete({})`). Voir 14.2. |
| Lien partie multijoueur ↔ profil | Ticket signé (section 14.3). |
| Tables D1 | Voir 14.5. |

### 14.2 Message « jeu terminé »

- Une ligne dans le jeu : `if (window.FMG) window.FMG.reportComplete({ stars, maxStars });`, quand **tous les niveaux ont été gagnés au moins une fois** ; `stars` = somme des meilleures étoiles de chaque niveau, gardées dans la sauvegarde `JEL_SAVE` ; `maxStars` = étoiles possibles, égal au champ `"etoiles"` de `game.json` (posé par `node scripts/etoiles-jeu.mjs <id> <n>`). Jeu sans étoiles : `reportComplete({})` ; jeu qui ne se termine jamais : aucun appel et `"sans_fin": true`.
- **Écart avec la section 5** (« un seul envoi ») : après la fin du jeu, chaque nouvelle victoire d'un niveau renvoie le message avec le total à jour, pour que « le meilleur résultat » de la section 11 puisse s'améliorer quand le joueur rejoue. Le serveur ne redonne jamais le bonus de fin et ne garde que le meilleur total (sans cumul) ; le lanceur n'envoie pas deux fois le même total.
- Transmission : `window.FMG.reportComplete` est fourni à tous les jeux par le lanceur (`SCRIPT_SUIVI`, `public/suivi.js`) → message `jel-termine` → `public/profil.js` (`noterTermine`) → envoi immédiat à `/api/profil` (`sync`). Le serveur vérifie : jeu publié et pas « sans fin », `maxStars` égal à `"etoiles"` du catalogue, `stars` ≤ `maxStars`, 60 s de jeu au moins sur ce jeu, plafond du jour. Refus provisoire (« trop court », plafond) : le navigateur réessaie pendant 7 jours.
- Contrôles : `validate-games.mjs` (appel, garde, accord avec `"etoiles"` / `"sans_fin"`), consignes et relecture de la boucle de nuit, compétence `ajouter-jeu-site` (le nombre d'étoiles possibles est demandé à l'utilisateur).

### 14.3 Multijoueur

- Turnstile à l'entrée : en ouvrant une partie en ligne, le lanceur demande au site un ticket (`/api/profil`, action `ticket`, Turnstile action `multi`), signé HMAC avec le secret `MULTI_SECRET` (numéro du profil, jeu, 30 min de validité), et l'envoie au Worker dès l'ouverture de la connexion. La partie démarre sans attendre : sans ticket (Turnstile refusé, pas de profil), elle se joue normalement, sans rien créditer.
- Le Worker (`multijoueur/src/partie.js`, `profil.js`, `ticket.js`) observe l'arbitre sans changer son protocole : début de manche, coups joués par chaque vrai joueur (pas ceux du robot à sa place), fin de manche (retour au salon). Il envoie alors le résultat de chaque joueur assis relié à un profil (`partie#manche`, profil, jeu, victoire = 1re place des règles, vrais joueurs présents, durée, coups) à `POST /api/profil-multi` (secret `MULTI_SECRET`). Le site l'enregistre une seule fois par manche et par joueur (`multi_resultats`), revérifie durée et coups, applique le barème et le plafond du jour.

### 14.4 Jeux mis à jour

Les 101 jeux appellent `reportComplete` (ou sont marqués `"sans_fin"`), avec `"etoiles"` dans `game.json`, `version` augmentée et `maj` au 30 octobre 2026. Quand un jeu ne gardait ses étoiles que dans son propre `localStorage` (qui ne marche pas dans le cadre du site), elles ont été ajoutées à ses données `JEL_SAVE`. Liste et cas particuliers : compte rendu de la pull request.

### 14.5 Tables D1

Créées automatiquement par `preparerTablesProfil` (`functions/_profil.js`) ; structure commentée : `migrations/0002_profils.sql`. `profils` (un par joueur : numéro, code, pseudo, avatar, cadre, XP, niveau, badges rares, série, dernier jour, compteurs multijoueur), `profils_appareils` (empreinte SHA-256 du jeton secret de chaque appareil, 10 par profil), `profils_jeux` (temps, fin, meilleures étoiles par jeu), `profils_gains` (gains par jour UTC : classements, plafonds), `profils_jours` (jours de visite), `multi_resultats`, `profils_limites`, `profils_blocages`, `profils_signalements`, `profils_evenements` (profils, codes, restaurations par jour), `fidelisation_jour`, `podiums` et `podiums_periodes` (section 14.9, `migrations/0004_podiums.sql`). Aucune table existante n'est modifiée.

### 14.6 Autres choix et écarts

- **Temps passé** : compté seulement quand un jeu est affiché et visible dans le lanceur (pas sur les pages du catalogue, pour ne pas récompenser une page oubliée ouverte). Le serveur ne compte jamais plus que le temps réellement écoulé depuis l'envoi précédent (+ 60 s), ce qui neutralise aussi deux onglets ouverts en même temps.
- **Envois à la base** : fin de jeu, passage de niveau (estimé sur l'appareil), toutes les 5 minutes de jeu, page cachée ou fermée (`sendBeacon`) ; à l'ouverture d'une page, seulement s'il y a quelque chose à envoyer ou un nouveau jour (sinon simple relecture, sans écriture, au plus toutes les 30 min) : quelques lignes écrites par joueur actif toutes les 5 minutes, loin de la limite gratuite de D1.
- **Code de sauvegarde** : 4 mots d'une liste de 2 048 mots français simples **sans accents** (`public/profil-mots.js` : « fusee » et non « fusée » ; un accent tapé est accepté) puis 2 chiffres de clé de contrôle (ex. `chat-lune-fusee-pomme-37`). Le code n'est créé qu'à la première demande (page « Mon profil »). Le retrouver relie l'appareil au profil : la progression de cet appareil est remplacée (le joueur est prévenu et doit confirmer). Chaque appareil a son propre jeton secret ; la base n'en garde que l'empreinte.
- **Bienvenue** : sur l'accueil, au premier passage d'un nouveau jour (série, bonus, nouveaux jeux depuis la dernière visite, sans les jeux 13+) ; ailleurs, une simple annonce. Le bloc « Nouveautés » existant de l'accueil met déjà en avant les jeux de la boucle de nuit.
- **Pastille** : dans l'en-tête de toutes les pages générées (coin haut droit, avant le choix de langue) et dans la barre du lanceur ; menu « Mon profil » / « Classement » (enrichi en novembre 2026 : section 14.12). Pages `/profil/` et `/classement/` (5 langues, non indexées, `public/chemins.js`).
- **Check vert** : sur toute vignette d'un jeu terminé (catalogue, Nouveautés, Tendances, pages des catégories et des jeux similaires, « Mes jeux » du profil), d'après la copie du profil gardée sur l'appareil.
- **Profils inactifs** : effacés après 2 ans sans visite (avec tout ce qui s'y rattache) ; gains par jour, jours de visite et manches : 13 mois.
- **Consentement** : le profil est un service que le joueur utilise (comme la sauvegarde des jeux) ; il marche que les cookies soient acceptés ou refusés. Politiques de confidentialité, de cookies et conditions d'utilisation (fr, en) mises à jour.
- **En local** (`npm run dev`) : la vraie API du profil tourne dans `scripts/serve.mjs` avec une base SQLite en mémoire (sans Turnstile : code de sauvegarde à retrouver et ticket multijoueur indisponibles).
- **Tests** : `node scripts/tester-profil.mjs` (code de sauvegarde, expérience, séries, étoiles, anti-triche multijoueur, classement, indicateurs), dans `validate.yml`.

### 14.7 À faire par le propriétaire

- Poser le secret `MULTI_SECRET` (une même valeur longue et aléatoire) dans Cloudflare Pages (variables du projet) **et** dans le Worker (`npx wrangler secret put MULTI_SECRET` dans `multijoueur/`, ou tableau de bord) : sans lui, les manches en ligne ne créditent rien (le reste du profil marche).
- Dans Turnstile, rien à changer : les nouvelles actions (`code`, `multi`) utilisent la même clé.
- Réinstaller la compétence `outils/ajouter-jeu-site-v2.zip` dans claude.ai.

### 14.8 Avatars dessinés, rangs, auras et cadres (novembre 2026)

Demande du propriétaire : des avatars qui montrent qu'on devient plus fort (personnages, héros, choses futuristes), dans le style de la planche « Planètes douces » choisie parmi trois propositions.

- **Rangs** (`RANGS` de `public/profil-reglages.js`, textes `rang.<id>`) : Apprenti (niveaux 1 à 9), Explorateur (10), Aventurier (20), Héros (30), Champion (40), Légende (50), Titan (70), Cosmique (90 à 100). Affichés à côté du niveau sur le profil (« Niveau 52 · Légende »), lus par la pastille pour les lecteurs d'écran ; annonce « Nouveau rang » au passage.
- **Aura** : autour du grand avatar du profil, de plus en plus riche avec le rang (lueur lilas, lune en orbite, lueur dorée, deux orbites et étincelles, anneau de planète, anneaux pointillés et trois lunes, couronne d'étoiles). Ailleurs (pastille, classement, amis), une petite lueur de la couleur du rang. Les mouvements (orbites, scintillement) jouent sur la pastille, le profil, les choix de cadre et les annonces, jamais dans les listes, et jamais si l'appareil demande moins de mouvement.
- **Avatars** : 65 dessins en aplats (`public/avatars-dessins.js`, contenu d'un `<svg viewBox="0 0 100 100">`, découpé en disque). Les 29 anciens identifiants sont gardés (aucun joueur ne perd son avatar) et redessinés ; 36 nouveaux s'ajoutent, des animaux du début aux héros, chevaliers, dragons et gardiens cosmiques des hauts niveaux, jusqu'à la mascotte Free Micro Games (niveau 100). Un avatar pas encore débloqué apparaît en silhouette avec son niveau (ou un cadenas pour un badge) ; le profil montre le prochain à débloquer avec la distance en niveaux. Sous le grand avatar du profil, le bouton « Changer mon avatar » (`profil.apparence.changer`) fait défiler la page jusqu'au choix des avatars. Le champ `picto` (emoji) des réglages ne sert plus qu'en secours.
- **Fond** : le même pour tous les avatars, une petite planète lilas éclairée en haut à gauche (dégradé `fmg-planete` de `public/avatars.js`, choisi par le propriétaire parmi plusieurs planches de fonds plus clairs) ; le fond sombre propre à chaque dessin (premier cercle de `avatars-dessins.js`) est remplacé à l'affichage et ne sert plus qu'à la silhouette et aux planches.
- **Cadres** : 13, dessinés en SVG par-dessus l'avatar (`public/avatars.js`) ; les 7 anciens gardent leur identifiant.
- **Affichage** : une seule fonction, `peindreAvatar` (`public/avatars.js`), pour la pastille, le profil, le classement, les amis, les choix et les annonces ; style : bloc « Avatars » de `public/style.css`. Rien de ce qui vient du serveur n'entre dans le dessin (seulement des identifiants connus des réglages).
- **Contrôles** (`scripts/tester-profil.mjs`) : un dessin par avatar, dessins sans identifiant, adresse, dégradé, texte ni script, fond rond d'abord ; un dessin par cadre, une aura par rang ; noms des avatars, cadres et rangs dans les 5 langues.
- **Ajouter un avatar** : une ligne dans `AVATARS` (identifiant définitif, niveau ou badge), son dessin dans `avatars-dessins.js` (mêmes règles : aplats, fond sombre teinté, lisible en 32 px), son nom `avatar.<id>` dans les 5 fichiers `public/i18n/site/*.json`, puis `node scripts/tester-profil.mjs`.

### 14.9 Historique des podiums, trophées et badges du classement (novembre 2026)

Demande du propriétaire : garder sur le long terme les 1er, 2e et 3e de chaque semaine et de chaque mois, les montrer sous le classement, et les récompenser (badges, trophées). Choix du propriétaire : **classement général seulement** (pas les étoiles ni les jeux multijoueurs) ; toutes les récompenses proposées (badges de première fois, vitrine de trophées, paliers, cadre et couronne).

- **Enregistrement** : à la fin de chaque semaine (lundi 00:00 UTC) et de chaque mois, les 3 premiers du classement général (XP de la période, niveau 2 au moins, mêmes règles que le classement) sont figés dans la table `podiums` (`archiverPodiums`, `functions/_profil.js`), par la tâche quotidienne (`/api/stats-jour`, 06:37 UTC) ou, si elle n'est pas passée, par `/api/classement` au passage (`assurerPodiums`). Égalité de points : même place (deux 1ers puis un 3e), 10 lignes au plus par période (`PODIUM_LIGNES_MAX`). Une période sans joueur classé est notée dans `podiums_periodes` et n'apparaît pas dans l'historique. Les semaines et mois déjà passés depuis le premier gain (30 octobre 2026) sont enregistrés au premier passage. Gardés sans limite ; un profil effacé (2 ans sans visite) perd son lien (`profil` à NULL) : « Ancien joueur », et un nouveau profil qui reprendrait le même numéro n'hérite de rien.
- **Historique** (page du classement, sous la liste, quand « Classement » = Général) : « Podiums des semaines passées » ou « des mois passés » selon la période choisie ; une plaque par période (« Semaine 45 · du 2 nov. au 8 nov. 2026 », « Octobre 2026 ») avec 🥇 🥈 🥉, avatar, pseudo et points ; 8 périodes puis « Voir plus » (`HISTORIQUE_PAR_PAGE`). Pseudo et avatar d'aujourd'hui (un pseudo signalé et remis à « Joueur <nombre> » disparaît aussi de l'historique). API : `POST /api/classement` `{ "type": "historique", "periode", "avant" }`, cache 1 h (clé changée à chaque nouvelle période).
- **Couronnes** : dans le classement général (tous les joueurs et entre amis), petite couronne avant le pseudo des 3 premiers de la période précédente (semaine dernière en vue semaine, mois dernier en vue mois) : or pour le 1er, argent pour le 2e, bronze pour le 3e (demande du propriétaire), d'après leur place de la période passée et non leur rang actuel ; champ `couronnes: [{ id, rang }]` des réponses (`COURONNE_CHAMPION`).
- **Trophées** (page « Mon profil », avant les badges) : nombre de 1res, 2es et 3es places, pour les semaines et pour les mois, puis la liste des périodes (10, puis « Voir plus »). Champ `trophees` de l'état du profil.
- **Badges** (famille `podium`, 🏅) : première fois à chaque place, `podium-semaine-1`, `-2`, `-3` et `podium-mois-1`, `-2`, `-3` ; paliers `podiums-3`, `-10`, `-25` (podiums au total) et `podium-victoires-3`, `-10` (1res places au total). Ils sont tirés de la table `podiums` à chaque envoi du profil (`badgesMerites`) : le joueur les reçoit, avec l'annonce « Nouveau badge », au premier envoi après l'enregistrement du podium (aucune écriture concurrente sur le profil).
- **Cadre « Couronne »** : anneau d'or et couronne, débloqué par le badge `podium-mois-1` (1er d'un mois).
- **Réglages** : bloc « Podiums » de `public/profil-reglages.js`. **Tests** : `scripts/tester-profil.mjs` (section « Podiums »). Politique de confidentialité (fr, en) : podiums et durée de conservation.

### 14.10 Classement des étoiles par jeu (novembre 2026)

Consigne du propriétaire : sur la page de chaque jeu à étoiles, un classement des joueurs d'après leurs étoiles dans ce jeu, « obtenues / maximum », sur toute la durée, top 100 avec pages, position du joueur même hors du top, départage stable, très économe. La conception était laissée à Claude ; choix retenus :

- **Source** : aucune nouvelle table. Le classement lit `profils_jeux` (meilleur nombre d'étoiles de chaque profil dans chaque jeu), déjà écrite par le profil ; il n'ajoute donc aucune écriture par partie. Seuls les jeux avec `"etoiles"` dans `game.json` (et sans `"sans_fin"`) ont le bloc et sont acceptés par l'API. Un joueur y entre quand le jeu envoie `FMG.reportComplete` (tous les niveaux gagnés), comme pour les étoiles du profil, et dès le niveau 2 (`CLASSEMENT_NIVEAU_MIN`, comme les autres classements).
- **Départage** : étoiles décroissantes ; à égalité, **le premier arrivé à ce score passe devant** (nouvelle colonne `etoiles_le`, écrite seulement quand les étoiles augmentent) ; puis le numéro de profil. Chaque joueur a donc sa propre place (pas d'ex æquo), la même à chaque calcul. Les étoiles gagnées avant la colonne prennent la date de fin du jeu ; une ligne sans date passe devant.
- **Maximum** : le maximum affiché est `"etoiles"` du catalogue ; le serveur borne chaque score à ce maximum (`topClassementJeu`, `rangJeu`), et la page le borne encore.
- **API** : `POST /api/classement` avec `"perimetre": "jeu:<id>"` (même fonction, même forme de réponse : `top`, `moi`, plus `max`) ; `functions/_profil.js` : `jeuAEtoiles`, `topClassementJeu`, `rangJeu`.
- **Économie** : index partiel `profils_jeux_etoiles (jeu, etoiles DESC, etoiles_le, profil) WHERE etoiles > 0`, dans l'ordre du classement : le top se lit sans tri (une centaine de lignes de l'index et autant de profils), la position d'un joueur hors du top ne lit que les joueurs placés devant lui ; top gardé 5 minutes dans le cache de Cloudflare, position hors du top aussi (`CLASSEMENT_JEU_CACHE_S`) ; un joueur du top ne coûte aucune requête de plus (sa place est lue dans le top). Côté page : une seule requête, envoyée seulement quand le bloc approche de l'écran (il est sous le texte du jeu : qui touche « Jouer » sans descendre n'appelle rien) ; elle rapporte les 100 joueurs, et les pages de 10 (`CLASSEMENT_JEU_PAR_PAGE`) se tournent sans nouvelle requête.
- **Page** : bloc « Classement des étoiles » entre le texte du jeu et les jeux similaires (`gabarits/morceaux/classement-jeu.html`, posé par `pages-seo.mjs`, `public/classement-jeu.js`), hors du bloc de texte compté par `regles-seo.mjs`. Mêmes lignes que la page du classement : composant commun `public/classement-ligne.js` (médailles, avatar, niveau, « (toi) », signalement 🚩), utilisé aussi par `public/classement.js`. La liste s'ouvre sur la page du joueur ; au-dessus, « Ta position : 37e (48 / 60 ★) » (mène à sa ligne dans le top, simple indication au-delà), ou comment entrer s'il n'a pas d'étoiles.
- **Pannes** : hors ligne, serveur indisponible ou quota atteint : une phrase à la place de la liste (« Tu peux quand même jouer »), nouvel essai au retour du réseau ; rien d'autre de la page n'en dépend.
- **Textes** : clés `classementJeu.*` (5 langues). **Tests** : `scripts/tester-profil.mjs` (section « Classement des étoiles d'un jeu » : ordre et égalités, top 100, position hors du top, maximum, lecture par l'index, ancienne base mise à jour). Politique de confidentialité (fr, en). Coquille `v22`. Référence : `migrations/0005_classement-etoiles-jeu.sql`.
- **Non fait** (à décider) : classement par jeu entre amis ; choix d'un jeu dans la page `/classement/`.

### 14.11 Classements des jeux terminés (novembre 2026)

Demande du propriétaire : deux classements de plus sur la page `/classement/`, dans la même logique que les autres. Ses choix : périodes **Semaine** (par défaut), **Mois** et **Au total** ; **seuls les jeux à étoiles comptent** ; la coche verte reste en haut à droite de la jaquette.

- **Jeux terminés** (`termines`) : nombre de jeux à étoiles terminés par le joueur, comptés à la date de fin du jeu (`termine`).
- **Jeux terminés à 100 %** (`parfaits`) : parmi eux, ceux dont le meilleur score égale toutes les étoiles du jeu (`etoiles >= etoiles_max`), comptés à la date de la dernière étoile gagnée (`etoiles_le`, sinon `termine`).
- **Non comptés** : jeux sans étoiles (ils gardent leur coche, leur bonus et leur place dans le profil, dont le total peut donc être plus élevé que celui du classement) et jeux sans fin.
- **Même logique** : top 100, niveau minimal, à égalité même rang puis numéro de profil, position du joueur, signalement des pseudos, choix « Parmi : Mes amis ». Podiums, couronnes et historique restent réservés au classement général ; aucun badge ni aucune expérience en plus.
- **« Au total »** : proposé seulement pour ces deux classements (`CLASSEMENT_PERIODES_JEUX`, `periodeClassement` de `functions/_profil.js`) ; pour les autres, le serveur revient à la semaine et la page retire l'option.
- **Économie** : aucune nouvelle table ni colonne (`requetePoints` lit `profils_jeux`) ; index partiel et couvrant `profils_jeux_termines`, créé automatiquement (`migrations/0006_classement-jeux-termines.sql`) ; top gardé 5 minutes, position d'un joueur hors du top aussi.
- **Coche verte** : `marquerTermines` ne traite plus que les éléments qui ont une jaquette (le bloc de classement de la page d'un jeu porte aussi `data-jeu` et recevait une coche égarée).
- **Limite** : comme pour les étoiles, ces résultats viennent du navigateur (section 8) ; 60 s de jeu au moins et 10 nouveaux jeux terminés par jour au plus.
- **Textes** : clés `classement.termines`, `.parfaits`, `.total`, `.depuisToujours`, `.aide.*`, `.pointsJeux`, `.pasClasse.*` (5 langues). **Tests** : `scripts/tester-profil.mjs` (section « Classements des jeux terminés »), `scripts/tester-amis.mjs`. Politique de confidentialité (fr, en).

### 14.12 Page de profil en blocs dépliables et menu de l'avatar (novembre 2026)

Demande du propriétaire : la page empilait 11 blocs, et le code de sauvegarde était tout en bas. Il a choisi la page en blocs dépliables parmi trois maquettes, puis les entrées du menu.

- **Haut de la page** : la carte (avatar, pseudo, niveau, rang, expérience), puis **trois chiffres** : jours de suite (record dessous), étoiles (sur le total possible, avec une petite barre), jeux terminés (sur les jeux joués). La phrase « Prochain badge à N jours de suite » est placée dessous. Les anciens blocs « Jours de suite » et « Étoiles » disparaissent.
- **Blocs dépliables** (`<details class="profil-pli">`, qui s'ouvrent sans JavaScript) : Mes jeux (**ouvert par défaut**), Badges, Trophées, Parties à plusieurs, Mon avatar, Amis, Code de sauvegarde. Chaque ligne fermée montre un résumé (`profil.pli.*` : « 8 jeux », « 12 / 42 », « 1 trophée », « 17 victoires », « Prochain au niveau 15 », « 4 amis », « Pour changer d'appareil »). Rien de nouveau n'est gardé sur l'appareil.
- **Mes jeux** : filtres Tous / En cours / Terminés, 6 jeux puis « Voir tous mes jeux (n) » ; bouton « Continuer » pour un jeu en cours, « Rejouer » pour un jeu terminé.
- **Badges** : les badges gagnés viennent en premier. La grille a au moins deux colonnes sur téléphone (le retrait des listes de la page « legal » la ramenait à une seule).
- **Adresses** : `#bloc-jeux`, `#bloc-badges`, `#bloc-trophees`, `#bloc-multi`, `#bloc-apparence`, `#bloc-amis` (lien de la page Amis) et `#bloc-code` ouvrent le bloc et y descendent, même quand la page de profil est déjà ouverte. « Changer mon avatar » sur la carte ouvre `#bloc-apparence`.
- **Menu de la pastille** (`public/profil-pastille.js`) : en tête, un lien « Mon profil » avec l'avatar, le pseudo, le niveau, le rang et la barre d'expérience. Viennent ensuite Mes jeux (nombre de jeux joués), Mes badges (gagnés / total), Classement, Amis (avec les demandes en attente), un filet, Changer mon avatar et Sauvegarder mon profil. L'entrée « Reprendre le dernier jeu » a été proposée puis écartée par le propriétaire.
- **Textes** : `profil.chiffre.*`, `profil.pli.*`, `profil.jeux.filtre*`, `profil.jeux.videFiltre`, `profil.jeux.plus`, `profil.jeux.continuer*`, `profil.menu.*` (5 langues).

### 14.13 Sauvegardes des jeux d'un appareil à l'autre (novembre 2026)

Demande du propriétaire : avec le code de sauvegarde, le profil suivait déjà d'un appareil à l'autre (niveau, badges, étoiles, jeux terminés), mais pas la reprise *dans* un jeu (`save_<id>`, le niveau où « Continuer » ramène), qui restait sur chaque appareil (section 1). Désormais, elle suit aussi.

- **Choix du propriétaire (19 novembre 2026)** :
  - si un seul appareil a joué depuis la dernière synchronisation, sa sauvegarde gagne, même plus basse (une « Nouvelle partie » est respectée) ;
  - si les deux ont joué entre deux synchronisations (conflit, par exemple l'un hors ligne), la plus avancée gagne : niveau, puis score, puis la plus récente ;
  - un effacement (bouton « Effacer la sauvegarde », ou le jeu qui efface lui-même) suit sur les autres appareils, sauf en cas de conflit, où une sauvegarde qui existe bat l'effacement ;
  - au lancement d'un jeu, le lanceur attend 2 s au plus la sauvegarde du serveur, seulement pour un profil relié à au moins 2 appareils ;
  - Terres Cubiques ne change pas : ses mondes restent sur l'appareil (export de fichier). Les gros jeux à carte pourront être traités à part plus tard (`SAUVEGARDES_HORS_NUAGE`).
- **Aucun jeu modifié** : `public/save.js` (recopié dans les jeux) ne change pas. Tout passe par le lanceur, qui voit déjà chaque écriture (message `jel-sauvegarde`, `null` = effacement).
- **Principe : une version par sauvegarde.** Le serveur garde, par profil et par jeu, le texte de la sauvegarde (`NULL` : effacée) et une version qui augmente à chaque changement accepté (table `profils_sauvegardes`, `migrations/0007_sauvegardes-jeux.sql`). L'appareil retient la dernière version qu'il connaît et si sa sauvegarde a changé depuis (`fmg-sauvegardes`, `public/sauvegardes-nuage.js`). Un envoi dont la version est la bonne est accepté. Sinon, c'est un conflit, réglé par la règle ci-dessus (`fusionnerSauvegarde`, `functions/_profil.js`). Un envoi à la fermeture de la page (`sendBeacon`, réponse non lue) est reconnu par l'empreinte de son contenu : la sauvegarde suivante du même appareil n'est pas prise pour un conflit. Deux appareils qui écrivent au même instant : écriture conditionnelle, le second reçoit « reessayer » et renvoie au passage suivant.
- **Envois** : les sauvegardes changées partent avec les envois du profil (`sync` : fin de jeu, toutes les 5 minutes de jeu, fermeture de la page, ouverture d'une page s'il reste quelque chose à envoyer), 20 au plus et 200 000 caractères au plus par envoi ; à la fermeture, seulement ce qui tient dans 60 000 caractères (limite de `sendBeacon`). Au premier passage sur un appareil, toutes les sauvegardes déjà présentes partent (sans version : fusionnées avec celles du profil).
- **Lecture au lancement** : action `sauvegarde` de `/api/profil`, en même temps que le fichier du jeu (`chargerJeu` de `public/play.js`, `sauvegardeAuLancement` de `public/profil.js`), seulement si l'état du profil compte au moins 2 appareils (`appareils`, nouveau champ de l'état). Une réponse arrivée après 2 s est ignorée pour cette partie : le jeu a déjà démarré avec la sauvegarde de l'appareil, et la lecture suivante s'en charge. Hors connexion ou serveur en panne : aucune attente.
- **Code de sauvegarde saisi** : la progression du profil remplace celle de l'appareil (comme avant), et les sauvegardes des jeux de l'appareil repartent sans version. Pour chaque jeu, la plus avancée gagne. Un appareil apprend qu'il y en a un autre à son prochain envoi ou à la relecture de son profil (30 minutes au plus).
- **Limites** : une sauvegarde de plus de 64 000 caractères reste sur l'appareil (`SAUVEGARDE_SERVEUR_MAX` ; Poussière d'Empire en fait moins de 20 000). Une sauvegarde qui n'est pas au format de `save.js`, ou un jeu absent du catalogue, est refusée sans erreur et reste sur l'appareil. Le corps de `sync` et de `sauvegarde` peut atteindre 256 Ko ; les autres actions restent à 16 Ko.
- **Coûts** : une écriture D1 par sauvegarde changée, dans le même lot que l'envoi du profil ; un appel de fonction par lancement de jeu, seulement pour les profils reliés à plusieurs appareils ; environ 1 Ko par sauvegarde en général. Effacées avec le profil (2 ans sans visite).
- **Réglages** : bloc « Sauvegardes des jeux » de `public/profil-reglages.js`. **Textes** : `profil.code.explication` et `profil.code.confirmer` complétés (5 langues). Politiques de confidentialité et de cookies (fr, en). **Tests** : `scripts/tester-profil.mjs` (section « Sauvegardes des jeux »), `scripts/tester-sauvegardes-nuage.mjs` (module de l'appareil, puis deux appareils dans le navigateur, dans `validate.yml`).

### 14.14 Invitation à choisir un pseudo (novembre 2026)

Demande du propriétaire : beaucoup de joueurs restent « Joueur <nombre> » alors qu'ils reviennent plusieurs jours, et ne savent pas que la pastille du haut ouvre un menu (avatar, badges, classement). Il a choisi la « planche C » parmi trois propositions (26 novembre 2026), sur l'accueil seulement, avec un retour 3 jours après la croix.

- **Bannière fine** en haut de l'accueil, sous l'en-tête (`#invite-pseudo`, `gabarits/accueil.html`) : l'avatar du joueur, « Choisis ton pseudo », « Sans pseudo, pas de médaille ni de podium au classement » (jusqu'au 12 décembre 2026 : « Un nom à toi pour le classement et tes amis », section 14.15), bouton « Choisir », croix. Elle partage la mise en forme de « Installer l'appli » (classes `installer-*`), avec un liseré doré.
- **Fenêtre** (`#invite-pseudo-fenetre`, `<dialog>`, en bas de l'écran sur téléphone, au centre sur ordinateur) : le nom actuel, le champ du pseudo avec le rappel « N'écris jamais ton vrai nom » (mêmes règles et messages que la page du profil, `profil.pseudo.*` ; le serveur décide), puis « Tout est dans ton avatar » : une démonstration animée en CSS (un doigt touche une copie de la pastille, avec le vrai avatar, le menu se déplie et ses lignes s'allument : Changer mon avatar, Mes badges, Classement) et trois raccourcis vers ces pages. Pas de fichier GIF : l'animation est nette, légère et traduite. Elle reste figée, menu ouvert, si l'appareil demande moins de mouvement. Sur téléphone, le clavier ne s'ouvre qu'au toucher du champ (sinon il cacherait la démonstration).
- **Pseudo accepté** : « Bienvenue, … ! » pendant 1,8 s, puis la fenêtre et la bannière se ferment et le vrai menu de la pastille s'ouvre une fois (`ouvrirMenu`, `public/profil-pastille.js`), avec le nouveau nom en tête.
- **Quand** : profil sans pseudo, venu `INVITE_PSEUDO_JOURS` (3) jours différents, pas forcément de suite. Les jours sont comptés sur l'appareil à chaque page du site, lanceur compris (`compterJour`, appelé par la pastille). Pour les joueurs venus avant la bannière, on prend aussi le record de jours de suite (`serieRecord`) et les jours où ils ont commencé ou joué en dernier un jeu (`jeux[].premiere`, `derniere` de l'état) : ils la voient dès la mise en ligne.
- **Jamais obligatoire** : la croix la cache `INVITE_PSEUDO_RAPPEL_JOURS` (3) jours, puis elle revient, tant que le pseudo est « Joueur <nombre> » (aussi s'il y revient : retour au pseudo de départ, pseudo signalé). Fermer la fenêtre sans valider laisse la bannière pour cette visite. Stockage refusé : jamais montrée (la croix ne pourrait pas être retenue).
- **Un seul encart à la fois** : elle passe avant « Installer l'appli ». Si elle est montrée (ou sa place gardée) pendant une visite, celle d'installation attend la visite suivante, sans changer sa mémoire (`installer.js`, évènement `fmg-invite-pseudo`). La carte « Bon retour ! » peut apparaître le même jour, plus bas.
- **Rien ne bouge** : sa place est gardée dès le chargement à la visite suivante (classe `avec-invite-pseudo` posée par le script de tête de l'accueil, qui ne pose alors pas `avec-installer`).
- **Mémoire sur l'appareil** : `fmg-invite-pseudo` = `{ jours, dernier, masqueeJusqua, montree }` (stockage technique, politique de cookies fr et en). Rien de nouveau n'est envoyé au serveur ni gardé dans la base.
- **Fichiers** : `public/invite-pseudo.js` (module, aussi dans la coquille hors ligne), `public/profil-pastille.js`, `public/installer.js`, `gabarits/accueil.html`, bloc « Choisis ton pseudo » de `public/style.css`, réglages « Invitation au pseudo » de `public/profil-reglages.js`. **Textes** : `invitePseudo.*` (5 langues). **Test** : `scripts/tester-invite-pseudo.mjs` (navigateur, vraie API du profil ; `--captures` : images dans `captures/invite-pseudo/`), dans `validate.yml`.

### 14.15 Podium réservé aux joueurs avec un pseudo, et nouveautés (décembre 2026)

Demandes du propriétaire (12 décembre 2026) : sur les podiums, seulement des joueurs qui ont choisi un pseudo, le top 100 gardant les joueurs sans pseudo (« Joueur <numéro> ») ; une fonction réutilisable pour annoncer les nouveautés, écrite depuis `/idees` ; prévenir les joueurs dès maintenant, et insister sur le pseudo.

- **Podium** : à partir de la semaine du 7 au 13 décembre 2026 (figée le lundi 14 décembre à 00:00 UTC), puis du mois de décembre, les places des podiums de la semaine et du mois ne sont données qu'aux joueurs avec un pseudo (`calculerPodium` et `podiumAvecPseudo` de `functions/_profil.js` : période qui finit le 13 décembre 2026 ou après, `PODIUM_AVEC_PSEUDO_DEPUIS`). Les podiums déjà enregistrés ne changent pas. Le pseudo compte au moment où le podium est figé.
- **Médailles** : 🥇 🥈 🥉 du classement en cours et du classement des étoiles d'un jeu vont aux trois premiers **joueurs avec un pseudo** ; un joueur sans pseudo garde sa place et son rang, sans médaille (`medailles` de `public/classement-ligne.js`). Couronnes et historique ne changent pas (ils viennent des podiums).
- **Messages sur le pseudo** : règle sous le titre du classement (`classement.reglePseudo`) ; pour un joueur sans pseudo, rappel avec un bouton « Choisir mon pseudo » (`#classement-pseudo`, `classement.sansPseudo`) ; même rappel sur la page du profil (`#profil-pseudo-rappel`, `profil.pseudo.rappel`) ; l'adresse `#pseudo` du profil ouvre le choix du pseudo. Bannière « Choisis ton pseudo » (section 14.14) réécrite : « Sans pseudo, pas de médaille ni de podium au classement » (`invitePseudo.banniere`, `invitePseudo.actuel`).
- **Nouveautés : écriture** dans l'onglet « Nouveautés » de `/idees` (Cloudflare Access) :
  - titre (60 caractères), phrase (160) et texte complet facultatif (1 000, fenêtre « En savoir plus ») dans les 5 langues, le français obligatoire ; une langue vide prend l'anglais, puis le français (choix du propriétaire ; un bouton de traduction automatique viendra plus tard) ;
  - joueurs visés : tous, sans pseudo ou avec pseudo ;
  - bouton : aucun, Choisir mon pseudo, Voir le classement, Mon profil, Mes amis, et depuis le 17 décembre 2026 Mon code de sauvegarde, Jeux multijoueur, Proposer un jeu (liste fermée `NOUVEAUTES_ACTIONS`, jamais de lien vers un autre site ; section 14.16) ;
  - début et fin (saisis à l'heure de l'appareil, gardés en millisecondes ; fin vide : sans fin), retour après la croix (0 à 30 jours, 3 par défaut), active ou retirée.
  - Table `nouveautes` (créée par `preparerTablesProfil`, référence `migrations/0008_nouveautes.sql`), sans aucune donnée sur les joueurs ; `POST /api/idees` `{ "type": "nouveautes" | "nouveaute-enregistrer" | "nouveaute-effacer" }` (`functions/_nouveautes.js`).
- **Nouveautés : envoi** avec l'état du profil (champ `nouveautes` : annonces en cours ou qui commencent dans moins d'un jour, 5 au plus, liste gardée 1 minute par instance du serveur) : aucun appel en plus. Un appareil reçoit une annonce à la relecture de son profil (30 minutes au plus) ou à son prochain envoi.
- **Nouveautés : affichage** (`public/nouveautes.js`) :
  - bannière en haut de l'accueil (`#nouveaute-banniere`), liseré et étoile dorés, jamais le jour de la toute première visite (`NOUVEAUTES_JOURS_VISITE`) ; sur téléphone (moins de 760 px), bouton et « En savoir plus » sur une ligne sous le texte ; fenêtre « En savoir plus » (`#nouveaute-fenetre`) ; textes posés en `textContent`, jamais en HTML ;
  - croix : l'annonce revient au bout de « rappel » jours tant qu'elle est active et vise le joueur (choix du propriétaire : elle insiste comme « Installer l'appli ») ; un bouton vers une page vaut lecture, l'annonce ne revient plus ; « Choisir mon pseudo » ouvre la fenêtre du pseudo de l'accueil (`ouvrirChoixPseudo` de `public/invite-pseudo.js`), et une annonce « sans pseudo » disparaît dès le pseudo choisi ;
  - un seul encart par visite, dans cet ordre : nouveauté, « Choisis ton pseudo », « Installer l'appli » (choix du propriétaire). L'encart montré est noté sur `<html data-encart>` : une annonce arrivée pendant que « Choisis ton pseudo » est affichée attend la visite suivante (rien ne saute), et après la croix de l'annonce, l'autre bannière attend aussi la visite suivante ;
  - rien ne bouge : à la visite suivante, sa place est gardée à sa hauteur mesurée (classe `avec-nouveaute` et variable `--nouveaute-hauteur` posées par le script de tête de l'accueil, si la largeur de l'écran n'a pas changé) ;
  - stockage refusé : jamais montrée. Mémoire sur l'appareil : `fmg-nouveautes` = `{ masquees, montree, hauteur, largeur }` (politique de cookies fr, en).
- **Réglages** : bloc « Nouveautés » et `PODIUM_AVEC_PSEUDO_DEPUIS` de `public/profil-reglages.js`. **Textes** : `nouveautes.plus`, `nouveautes.action.*`, `classement.reglePseudo`, `classement.sansPseudo`, `profil.pseudo.rappel` (5 langues). Politique de confidentialité (podiums parmi les joueurs avec un pseudo) et de cookies (fr, en). Coquille `v29`.
- **Tests** : `scripts/tester-profil.mjs` (sections « Podium réservé aux joueurs avec un pseudo » et « Nouveautés » : contrôle des champs, API de `/idees` avec un jeton Access, état du profil) ; `scripts/tester-invite-pseudo.mjs` (bannière dans le navigateur avec le vrai texte de la première annonce : priorités, place gardée, croix, bouton du pseudo, allemand à 360 px, ordinateur, langue sans texte ; onglet « Nouveautés » de `/idees` rempli à l'heure de Paris, avec un jeton Access d'essai ; médailles du classement de la semaine et du classement des étoiles d'un jeu ; adresse `/profil/#pseudo`).
- **Premières annonces** (posées par le propriétaire dans `/idees`) : « Podium : il te faut un pseudo », pour les joueurs sans pseudo, jusqu'au lundi 14 décembre 2026 à 01:00 (heure de Paris) ; puis la même règle au présent, sans date de fin.
- **Plus tard** : bouton « Traduire avec Claude » dans `/idees` ; déclencheurs de `validate.yml` pour `public/nouveautes.js` et `public/classement-*.js` (laissés de côté pour ne pas relancer le contrôle de tous les jeux le jour de la mise en ligne).

### 14.16 Annonces préparées et trois nouveaux boutons (17 décembre 2026)

Demandes du propriétaire (17 décembre 2026) : des annonces pour les fêtes et janvier, choisies parmi des idées proposées par Claude, mises **directement dans le site, dans les 5 langues**, sans rien recopier dans `/idees` ; trois nouveaux boutons.

- **Boutons** (`NOUVEAUTES_ACTIONS` de `public/profil-reglages.js`, `adresseAction` de `public/nouveautes.js`, textes `nouveautes.action.code|multijoueur|proposer`, menu « Bouton » de `/idees`) :
  - « Mon code de sauvegarde » (`code`) : page du profil, bloc du code déplié (`#bloc-code`, section 14.12) ;
  - « Jeux multijoueur » (`multijoueur`) : accueil, rubrique « Multijoueur » choisie (adresse `/#multijoueur`, lue par `public/app.js` au démarrage et à chaque changement d'ancre, puis retirée de l'adresse) ; sur l'accueil, la bannière se ferme aussitôt ;
  - « Proposer un jeu » (`proposer`) : formulaire public de demandes dans la langue de la page (`urlProposer`).
  - Comme les autres boutons vers une page, ils valent lecture : l'annonce ne revient plus. Un ancien `nouveautes.js` resté sur un appareil ne les connaît pas et ne montre simplement pas de bouton.
- **Annonces préparées** (`functions/_nouveautes-preparees.js`, choix du propriétaire « automatique à la mise en ligne ») : liste écrite dans le code, chaque annonce avec sa clé, ses joueurs visés, son bouton, son retour après la croix, ses dates (ISO, UTC) et ses textes dans les 5 langues (texte complet compris).
  - `semerNouveautes` (`functions/_nouveautes.js`), appelée une fois par instance du serveur depuis `preparerTablesProfil` : pour chaque clé absente de la table `nouveautes_graines` (`cle`, `le` ; référence `migrations/0009_nouveautes-preparees.sql`), un seul lot D1 ajoute l'annonce **puis** note sa clé. L'ajout est conditionnel (clé encore absente au moment d'écrire) : deux instances qui démarrent en même temps ne créent pas de doublon.
  - **Jamais deux fois** : une annonce préparée modifiée, retirée ou effacée dans `/idees` ne revient pas (sa clé reste notée). Le propriétaire les gère ensuite dans `/idees` comme les autres.
  - Sautée si une annonce du même titre français est déjà en cours, ou sans fin, à son début (cas de l'annonce du pseudo, peut-être déjà posée à la main) ; sa clé est quand même notée.
  - Une annonce refusée par `controlerNouveaute` est écartée avec un message dans le journal ; jamais d'erreur renvoyée au joueur.
  - Tests : drapeau `NOUVEAUTES_PREPAREES = 'non'` dans l'environnement des tests qui comptent les annonces (`tester-profil`, `tester-amis`, `tester-stats`, `tester-demandes`, `tester-sauvegardes-nuage`, `tester-invite-pseudo`) ; le serveur local (`scripts/serve.mjs`) les ajoute.
- **Annonces du 17 décembre 2026** (heure de Paris ; ordre d'affichage : la plus récente d'abord, jamais plus de 4 en cours en même temps, l'appareil en reçoit 5) :

| Clé | Titre français | Joueurs | Bouton | Retour | Début | Fin |
|---|---|---|---|---|---|---|
| `2026-12-podium-pseudo` | Podium : il te faut un pseudo | sans pseudo | Choisir mon pseudo | 3 j | 14/12 01:00 | sans fin |
| `2026-12-podium-chaque-semaine` | Le podium se joue chaque semaine | avec pseudo | Voir le classement | 7 j | 18/12 00:00 | sans fin |
| `2026-12-famille` | Joue en famille à Noël | tous | Jeux multijoueur | 2 j | 19/12 00:00 | 25/12 00:00 |
| `2026-12-nouveau-telephone` | Nouveau téléphone à Noël ? | tous | Mon code de sauvegarde | 3 j | 24/12 18:00 | 4/1 00:00 |
| `2027-01-bonne-annee` | Bonne année : le classement repart à zéro | tous | Voir le classement | 3 j | 1/1 01:00 | 8/1 01:00 |
| `2027-01-propose-ton-idee` | Ton idée peut devenir un jeu | tous | Proposer un jeu | 3 j | 8/1 01:00 | 22/1 01:00 |
| `2027-01-jeux-a-100` | Termine tes jeux à 100 % | tous | Voir le classement | 3 j | 12/1 01:00 | 26/1 01:00 |

  Comme toute annonce, elles ne s'affichent jamais le jour de la toute première visite d'un appareil (`NOUVEAUTES_JOURS_VISITE`). En anglais, espagnol et portugais, le podium se décide « le dimanche » et non « dimanche soir » : la semaine se clôt le lundi à 00:00 UTC, dimanche après-midi sur le continent américain.
- **Ajouter une annonce préparée plus tard** : une entrée de plus dans `functions/_nouveautes-preparees.js`, avec une clé jamais utilisée (`AAAA-MM-sujet`) ; ne jamais réutiliser ni renommer une clé (l'annonce reviendrait). `scripts/tester-profil.mjs` contrôle chaque entrée (clés uniques, 5 langues, `controlerNouveaute`, 4 annonces en cours au plus à chaque heure).

### 14.17 Temps de jeu sans limite par jour, et expérience perdue (30 décembre 2026)

Demande du propriétaire (30 décembre 2026) : le classement semblait figé. Il était juste, mais un joueur ne gagnait plus d'expérience après 60 minutes de jeu dans la journée, limite posée à la création du profil (30 octobre 2026). Décision : **aucune limite par jour**, et correction des défauts trouvés pendant la vérification.

- **Limite retirée** : `MINUTES_MAX_JOUR` vaut `Infinity` (un nombre remettrait une limite). Le réglage reste, car un ancien `profil.js` gardé quelques heures par le navigateur le lit encore. Rien n'est recalculé en arrière : le temps joué au-delà de 60 minutes avant cette date ne rapporte rien. Les autres plafonds ne changent pas (10 premières fins et 300 XP multijoueur par jour).
- **Ce qui protège encore des faux temps** : le temps crédité ne dépasse jamais le temps qui s'est vraiment écoulé.
  - `profils.sync_le` n'est plus la date du dernier envoi, mais la date jusqu'à laquelle le temps de jeu est crédité. Elle avance du temps crédité à chaque envoi.
  - Le temps écoulé sans être utilisé est gardé en réserve, 3 h au plus (`SECONDES_MAX_ENVOI`) : un envoi de fermeture arrivé après celui de la page suivante est compté en entier.
  - La tolérance de 60 s (`TOLERANCE_TEMPS_S`) est une avance, remboursée par les envois suivants. Avant, chaque envoi en donnait une nouvelle : sans la limite du jour, des envois répétés auraient donné de l'expérience sans fin.
- **Expérience perdue** : deux requêtes du même joueur qui se croisaient (fermeture d'un jeu et page suivante, deux appareils, fin d'une manche en ligne) partaient de la même lecture du profil, et la seconde effaçait l'expérience ajoutée par la première. Le niveau de plusieurs joueurs était donc un peu trop bas. Le classement, lui, additionne les gains : il était juste.
- **Bonus quotidien compté deux fois** dans les gains (donc dans le classement), pour la même raison (rare).
- **Correction** : `ecrireProfil` et `changerProfil` (`functions/_profil.js`). Le profil n'est écrit que s'il n'a pas changé depuis sa lecture (repère : `sync_le` et `multi`). Sinon l'expérience deviendrait `NULL`, ce que la colonne refuse : D1 annule tout le lot (gains, jeux, sauvegardes), le profil est relu et tout est recalculé (8 essais au plus). **Toute nouvelle écriture de l'expérience, du niveau, des badges, de la série ou du multijoueur passe par `changerProfil`.** Aucune table ni colonne nouvelle.
- **Étoiles d'un jeu agrandi** (inchangé, règle de la section 14.2) : quand un jeu reçoit de nouveaux niveaux, les étoiles d'un joueur qui l'avait déjà terminé ne montent qu'une fois tous les nouveaux niveaux gagnés.
- Tests : `scripts/tester-profil.mjs`, « Envois du même joueur qui se croisent » ; `scripts/d1-local.mjs` exécute maintenant un lot d'un seul bloc, comme D1.
