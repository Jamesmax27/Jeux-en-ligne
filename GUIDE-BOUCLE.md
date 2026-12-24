# Boucle de nuit — création automatique de jeux

## Comment ça marche

Une fois par nuit (programmée à 1 h 17 du matin à Paris en hiver, 2 h 17 en été ; GitHub la lance souvent plus tard), GitHub lance la **boucle de nuit**, sans votre ordinateur. Chaque passage suit 5 étapes :

1. **Concours d'idées** : la boucle garde 3 idées retenues d'avance dans chacune de vos trois catégories (13 ans et +, tout public solo, tout public multijoueur). S'il en manque, un **directeur créatif** (Claude) propose des concepts d'après `docs/formules-qui-marchent.md`, vos familles préférées, ce que font vraiment vos joueurs (quelles familles de jeux ils ouvrent, relancent ou quittent) et la liste des idées déjà ratées ; un **éditeur** les critique, jette les faibles et retravaille les autres ; puis **trois juges** les notent et les classent sans se lire : un joueur, un concepteur de jeux, l'éditeur du catalogue. Une idée est retenue avec 7,5 sur 10 de moyenne et une place dans la moitié haute de sa catégorie. Les autres sont rangées dans `idees-ecartees.json` avec la raison, et ne sont plus reproposées. Vos propres idées ne sont pas filtrées.
2. **Choix** : 2 idées au plus passent « en cours » : d'abord celles de votre page privée `/idees` (la plus ancienne en tête ; y compris les propositions des visiteurs que vous y avez acceptées), puis vos autres idées (source `humain`), dans l'ordre de la liste, puis celles de l'agent. Vos idées restent toujours prioritaires. Viennent ensuite les idées de l'agent, de la meilleure note à la moins bonne : **un jeu 13+ et un jeu tout public**, ce dernier solo une nuit, multijoueur la nuit suivante. Si aucune idée n'est assez bonne, la nuit ne produit aucun jeu. Même chose si la boucle a déjà utilisé sa part de votre abonnement cette semaine (voir « Consommation » en bas de page).
3. **Prototype** : un agent par jeu, en même temps. Chacun écrit un cahier de conception, puis code seulement **trois niveaux** (un début, un milieu, un niveau avancé), avec les vrais dessins, sons et effets. Il peut partir des **ateliers communs** (dossier `moteurs/`) : une base en 3D ou en 2D avec lumière, décors, personnages expressifs et particules, plus une soixantaine de bruitages et quinze styles de musique. Un second agent, le **testeur**, n'a rien vu du travail : il joue au jeu dans un navigateur, geste par geste, puis lui donne une note de plaisir et une note de beauté. À partir de 7 et 6,5, le jeu continue. Sinon, le créateur a **une** reprise, d'après les remarques du testeur, puis le testeur rejoue. Encore trop moyen : le jeu est **abandonné** la nuit même et l'idée ne revient plus (raison gardée dans `idees-ecartees.json`).
4. **Fabrication** : le prototype retenu devient un jeu complet. L'agent ajoute les autres niveaux, prouve que **chaque niveau peut être gagné** (le jeu contient un joueur automatique qui passe par les mêmes commandes que vous ; un robot le regarde jouer tous les niveaux), se relit avec la grille de plaisir et de beauté (`docs/boucle/exigences.md`), puis écrit les **textes de la page du jeu** d'après le jeu fini (titre et description pour Google, « À propos du jeu », « Comment jouer », compétences, texte de la jaquette), les traduit avec le reste du jeu, les contrôle (`scripts/regles-seo.mjs`, puis `scripts/verifier-seo.mjs`) et ouvre une **pull request**. La fiche du jeu reprend le genre, les univers et l'âge de l'idée. Pour un jeu multijoueur en temps réel, l'agent part d'un modèle annoté (`docs/gabarit-temps-reel.md`) et fait jouer de vraies parties à plusieurs dans un navigateur avant d'ouvrir la pull request. Avant la pull request, un contrôle final rejoue le jeu et vérifie le référencement : s'il refuse le jeu, l'agent le **répare une fois** d'après le rapport, puis le contrôle est refait, et la pull request ne s'ouvre que s'il passe (avant décembre 2026, tout le travail de la nuit était perdu). La description de la pull request indique si le référencement est conforme ; s'il ne l'est toujours pas, elle est ouverte quand même et c'est la vérification qui refusera le jeu. Rien n'est encore en ligne.
5. **Vérification** : pour chaque pull request, le robot rejoue le jeu et tous ses niveaux (chargement, erreurs, téléphone, toucher, hors ligne, fiche du catalogue, genres et univers dans les listes, traductions, référencement de la page du jeu), puis Claude y joue, le relit avec la grille de `CONSIGNES-JEU.md` (section 7) et lui donne deux notes : il faut **7 sur 10 en plaisir et 6,5 en beauté** pour être publié. Le résultat arrive en commentaire.
   - **Tout est bon** : la pull request est fusionnée. Le jeu est en ligne quelques minutes plus tard, avec sa page dans les 5 langues.
   - **Sinon** : l'agent créateur **répare le jeu une fois**, d'après les problèmes relevés par le robot et le relecteur (commentaire « 🔧 », étiquette `reparee`), puis la boucle se relance d'elle-même en vérification seule (0 jeu) pour le revérifier aussitôt. Un jeu déjà réparé mais **bien noté** (plaisir 7 et beauté 6,5 au moins), refusé pour une faute précise, a droit à une seconde et dernière réparation (étiquette `reparee-2`). Encore **trop moyen** (plaisir ou beauté) : le jeu est **abandonné**, rien n'est publié et l'idée ne revient plus (raison gardée dans `idees-ecartees.json`). Encore refusé pour une raison technique, ou réparation ratée : la pull request est fermée et l'idée revient en attente ; au 3e jeu refusé pour la même idée, celle-ci est mise de côté.
6. **Mise à jour** : les idées des jeux publiés passent dans `idees-archive.json` (statut `faite`, avec le nom du jeu).

Un passage dure en général de 2 à 8 heures : depuis le 23 décembre 2026, les agents utilisent **Claude Opus 5.6 en réflexion « extra high »** et prennent le temps de recommencer ce qui est moyen. Si un passage n'est pas fini à l'heure du suivant, le suivant attend.

Les consignes de chaque agent sont dans `docs/boucle/` : vous pouvez les lire et les changer, la nuit suivante les applique.

**Le référencement en bref** : chaque jeu a sa page (`/jeux/<id>/`, `/en/games/<id>/`…), générée à chaque publication à partir de sa fiche `game.json`. Ses textes ont des longueurs à respecter dans les 5 langues (détail dans `CONSIGNES-JEU.md`, section 4). Un jeu ajouté depuis le 24 octobre 2026 dont les textes ne sont pas conformes n'est pas publié : c'est pourquoi la vérification le refuse avant.

---

## La file d'idées

Trois fichiers à la racine du dépôt :

| Fichier | Contenu |
| --- | --- |
| `idees.json` | les idées à fabriquer : `"en_attente"` ou `"en_cours"` (en fabrication) |
| `idees-archive.json` | les idées réalisées : `"faite"`, avec `"jeu_id"` (le dossier du jeu) |
| `idees-ecartees.json` | les idées de l'agent recalées par le jury et les jeux abandonnés, avec la raison (la mémoire du concours d'idées). Pour redonner sa chance à une idée, copiez-la dans `idees.json` avec `"source": "humain"` |

Une idée ressemble à ceci :

```json
{
  "id": "coloriage-magique",
  "titre": "Coloriage magique",
  "description": "Colorie un dessin case par case en suivant les numéros. Âge conseillé : 4+.",
  "genre": "creation",
  "genres_secondaires": ["calcul"],
  "univers": ["animaux"],
  "ages": "4+",
  "source": "humain",
  "date_ajout": "2026-10-19",
  "statut": "en_attente",
  "jeu_id": null
}
```

- `id` : minuscules sans accents, chiffres et tirets, unique.
- **Genres et univers : uniquement ceux des listes fermées** de `public/taxonomie.js` (13 genres, 12 univers ; détail et contenu de chacun dans `CONSIGNES-JEU.md`, section 4). On écrit l'**identifiant** (`creation`, `animaux`…), jamais un mot inventé ni un identifiant retiré en octobre 2026 (`coloriage`, `ferme`, `abstrait`…) : sinon la boucle s'arrête avec un message d'erreur. « `autre` » seulement si rien ne correspond (il n'est jamais affiché sur le site).
- `genre` : le genre principal, un seul.
- `genres_secondaires` (facultatif) : 0 à 2 autres genres. Absent : l'agent créateur en ajoute s'il le juge utile.
- `univers` : 0 à 2 univers. Liste vide `[]` : l'agent les choisit.
- `ages` : l'âge conseillé, sous la forme `"6+"`. Le jeu reprendra exactement cet âge (la vérification refuse un jeu qui en a un autre). Sans ce champ, il est lu à la fin de la description (« Âge conseillé : 6+. »), comme pour les idées plus anciennes ; sans l'un ni l'autre, l'agent créateur le choisit.
- Rien à écrire pour Google : le titre et la description pour les moteurs de recherche, le texte de la page du jeu, les compétences et le texte de la jaquette sont rédigés par l'agent créateur d'après le jeu fini.
- `"essais"` (s'il apparaît) : nombre de jeux refusés pour cette idée. À 3, elle n'est plus choisie.
- `"issue"` (s'il apparaît) : numéro de la demande GitHub d'où vient l'idée (page privée `/idees`).

**Modifier la file à la main** : ouvrez `idees.json`, ajoutez, supprimez ou déplacez des idées (l'ordre de la liste est l'ordre de fabrication), puis « Commit to main » et « Push origin » dans GitHub Desktop. Ne touchez pas aux idées `"en_cours"` pendant qu'une boucle tourne. Pour vérifier le fichier sur votre PC : `npm run idees` (et `npm run taxonomie` pour les genres et univers).

**Changer la liste des genres ou des univers** (décision du propriétaire seulement) : suivre la liste en tête de `public/taxonomie.js` (le fichier lui-même et `ANCIENS_IDS` pour un identifiant retiré, les libellés dans les 5 fichiers `public/i18n/site/*.json`, les textes des pages de catégories `gabarits/textes/categories.*.json`, les icônes `scripts/icones/sources/`, les listes du formulaire `.github/ISSUE_TEMPLATE/idee-jeu.yml`, le reclassement des jeux et des idées), puis `npm run taxonomie` et `npm run seo` doivent afficher « tout est bon ». Les anciennes pages de catégorie sont redirigées toutes seules (`ANCIENS_IDS`).

---

## Mise en place

Les réglages de l'ancienne boucle restent valables (jeton Claude, application Claude, permissions). Pour une installation neuve :

### 1. Installer l'application Claude sur GitHub

1. Ouvrez https://github.com/apps/claude et cliquez sur **Install**.
2. Choisissez **Only select repositories**, puis cochez uniquement `Jeux-en-ligne`.
3. Validez.

### 2. Créer le jeton de votre abonnement Claude

Ce jeton permet à GitHub d'utiliser votre abonnement Claude. Il est valable un an.

1. Ouvrez **PowerShell** (menu Démarrer → tapez « PowerShell »).
2. Installez Claude Code :

   ```powershell
   irm https://claude.ai/install.ps1 | iex
   ```

3. Fermez et rouvrez PowerShell, puis tapez :

   ```powershell
   claude setup-token
   ```

4. Une page s'ouvre dans le navigateur : acceptez. Le jeton s'affiche dans PowerShell.
5. **Copiez-le** (il n'est enregistré nulle part) et ne le partagez avec personne.

### 3. Donner le jeton à GitHub

1. Sur github.com, ouvrez votre dépôt → **Settings** → **Secrets and variables** → **Actions**.
2. Cliquez sur **New repository secret**.
3. Nom : `CLAUDE_CODE_OAUTH_TOKEN`. Valeur : le jeton copié. Cliquez sur **Add secret**.

### 4. Autoriser GitHub à ouvrir des pull requests

1. Toujours dans **Settings** → **Actions** → **General**, descendez jusqu'à **Workflow permissions**.
2. Choisissez **Read and write permissions**.
3. Cochez **Allow GitHub Actions to create and approve pull requests**.
4. Cliquez sur **Save**.

### 5. Premier essai, sans attendre la nuit

1. Onglet **Actions** du dépôt → **Créer des jeux (boucle de nuit)** dans la liste de gauche.
2. Cliquez sur **Run workflow**, choisissez **1** jeu pour ce premier essai, puis le bouton vert **Run workflow**.
3. Attendez la fin (1 à 2 heures) : une coche verte apparaît.
4. Onglet **Pull requests** → filtre « Closed » : « Nouveau jeu : … » est fusionnée (pastille violette) ou fermée, avec un commentaire qui explique pourquoi.

---

## Au quotidien : suivre les jeux (2 minutes)

- **Ce qui s'est passé cette nuit** : onglet **Actions** → **Créer des jeux (boucle de nuit)** → le dernier passage. Le résumé en bas de page liste chaque pull request : fusionnée, refusée, ou en attente. Pour une pull request refusée, il donne directement la raison : les 3 premiers problèmes (plus le premier problème de référencement s'il n'en fait pas partie), puis « (+ N autre(s)) ». Un avertissement signale aussi, dès la fabrication, un jeu dont les textes de référencement ne sont pas conformes.
- **Jeux fusionnés** (onglet Pull requests, filtre « Closed », pastille violette) : ils sont en ligne. Le commentaire donne la grille point par point et quelques conseils.
- **Jeux refusés** (pull request fermée, pastille rouge) : le commentaire liste tous les problèmes ; ceux du référencement commencent par « Référencement : ». L'idée est déjà remise en attente.
- **« ⚠️ Vérification interrompue »** (limite d'utilisation de l'abonnement, panne…) : rien n'est décidé, la pull request reste ouverte et sera vérifiée au passage suivant. Pour ne pas attendre : **Actions** → **Créer des jeux (boucle de nuit)** → **Run workflow** avec **0** jeu. Si c'est le robot qui tombe en panne ou reste bloqué sur le jeu (35 min au plus), la pull request reçoit l'étiquette `panne-verification` ; à la deuxième panne, elle est fermée et l'idée remise en attente, sans compter d'essai. Une relecture interrompue par la limite d'utilisation ne compte pas.
- **« 🔧 Jeu réparé après le refus »** : le jeu avait été refusé, l'agent l'a corrigé (le commentaire dit quoi) ; il est revérifié dans le passage relancé juste après. Si un autre passage attendait déjà son tour, il n'y a pas de relance : la revérification se fait au passage suivant.
- **Jeu abandonné avant la pull request** (contrôle final raté même après la réparation) : le résumé du passage donne les premières erreurs, et l'archive `abandon-<idée>` (onglet « Artifacts » du passage, gardée 7 jours) contient le rapport complet et les captures.

## Fusion automatique : la couper ou la remettre

Elle est **active** par défaut. Pour revenir à une fusion manuelle :

1. Sur github.com, dépôt → **Settings** → **Secrets and variables** → **Actions** → onglet **Variables**.
2. **New repository variable** : nom `FUSION_AUTO`, valeur `non`, puis **Add variable**.

Les jeux validés reçoivent alors l'étiquette `valide` et restent ouverts : à vous de cliquer « Merge ». Leur idée est archivée au passage suivant. Les jeux refusés sont toujours fermés. Pour remettre la fusion automatique : supprimez la variable.

Si une règle de protection de `main` exige une relecture humaine, la boucle ne peut pas fusionner : les jeux validés reçoivent l'étiquette `valide` et un commentaire vous demande de cliquer « Merge ».

## Choisir le nombre de jeux multijoueurs

Depuis le 17 décembre 2026, les jeux multijoueurs de la boucle sont des **jeux de fête en temps réel** : de 2 à 8 joueurs, parties de 2 à 5 minutes, robots aux places libres, partie rapide ou partie privée avec un code de 4 caractères à donner à ses amis, et 20 niveaux à jouer seul contre des robots (sur le modèle de « Serpentin » et « Bataille des cellules »). La boucle ne fabrique plus de jeux au tour par tour ; ceux déjà publiés restent en ligne.

1. Sur github.com, dépôt → **Settings** → **Secrets and variables** → **Actions** → onglet **Variables**.
2. **New repository variable** : nom `MULTI_BOUCLE`, valeur de `0` à `2` (le nombre de jeux multijoueurs par nuit, sur les 2 jeux d'un passage), puis **Add variable**. Pour la changer : crayon à côté de la variable.

- `1` (votre réglage) : le jeu tout public est multijoueur **une nuit sur deux**, solo l'autre nuit. Le concours garde d'avance 3 idées multijoueurs retenues par le jury. S'il n'y en a aucune d'assez bien notée, le jeu est solo.
- `0` ou variable supprimée : jeux solo seulement ; les idées multijoueurs attendent dans la file.
- **Essayer sans toucher à la variable** : **Actions** → **Créer des jeux (boucle de nuit)** → **Run workflow**, laisser la branche `main`, **1** jeu et **Jeux multijoueurs en temps réel de ce passage** = **1**. Conseillé avant de poser `MULTI_BOUCLE` la première fois. Lancé depuis une autre branche que `main`, un passage ne fait travailler aucun agent.
- Un jeu multijoueur demande plus de temps : sa vérification joue de vraies parties à plusieurs dans un navigateur (12 à 20 minutes, 50 au plus).
- Après sa publication, le serveur multijoueur est redéployé tout seul.
- À regarder de temps en temps : https://multi.freemicrogames.com/tr/etat (parties du jour : en direct entre les appareils, par le relais du serveur, refusées). Le relais a un budget par jour dans l'offre gratuite de Cloudflare ; au-delà, une nouvelle partie qui en aurait besoin se joue contre des robots. Passer à l'offre payante (5 $ par mois) n'est utile que si les refus deviennent fréquents.

## Choisir le nombre de jeux pour adolescents (13 ans et +)

Par défaut, l'agent d'idées propose un jeu « 13+ » de temps en temps, au hasard. Pour en fixer le nombre :

1. Sur github.com, dépôt → **Settings** → **Secrets and variables** → **Actions** → onglet **Variables**.
2. **New repository variable** : nom `ADOS_BOUCLE`, valeur de `0` à `2` (le nombre de jeux 13+ par nuit, sur les 2 jeux d'un passage), puis **Add variable**. Pour la changer : crayon à côté de la variable.

- `1` (votre réglage) : chaque nuit fabrique 1 jeu 13+ et 1 jeu tout public. Le concours garde d'avance 3 idées 13+. S'il n'y en a aucune d'assez bien notée par le jury, une autre idée prend la place.
- `0` : plus aucun jeu 13+ proposé par l'agent.
- Variable supprimée : retour au hasard.
- Vos propres idées (page `/idees`, formulaire) passent toujours en premier, quels que soient `ADOS_BOUCLE` et `MULTI_BOUCLE`, même avec `0`, et comptent dans le nombre ; les jeux 13+ et multijoueurs de l'agent prennent les places restantes. Exemple : 1 idée à vous en attente, `ADOS_BOUCLE` = 1 → votre jeu + 1 jeu 13+ (si votre idée est déjà 13+, elle compte : le 2e jeu est pour les plus jeunes).
- Un jeu multijoueur 13+ compte à la fois comme multijoueur et comme 13+.
- La valeur est un nombre **par nuit** (depuis le 19 novembre 2026 ; avant, c'était « sur 5 jeux », réparti sur les nuits, et une nuit sur deux n'avait aucun 13+).

## Des jeux de saison et d'actualité

La boucle peut s'inspirer des fêtes à venir (Noël, Halloween, Pâques, Carnaval, Thanksgiving, Festa Junina…) et des recherches qui montent sur Google. C'est coupé par défaut. Pour l'activer et choisir combien de jeux en tirer :

1. Sur github.com, dépôt → **Settings** → **Secrets and variables** → **Actions** → onglet **Variables**.
2. **New repository variable** : nom `TENDANCES_BOUCLE`, valeur de `0` à `2` (le nombre de jeux de saison ou d'actualité par nuit), puis **Add variable**. Pour la changer : crayon à côté de la variable.

Ce qui se passe ensuite :

- **Fêtes** : la liste est dans `calendrier-saisons.json`, à la racine du dépôt (23 fêtes et saisons des pays des 5 langues). Vous pouvez en ajouter, en retirer ou changer leurs pistes de thèmes ; `node scripts/inspirations.mjs calendrier 2027` affiche leurs dates. Un jeu de saison n'est fabriqué que **de 6 semaines à 1 semaine avant la fête**, le temps que Google trouve sa page. Une idée de Noël qui n'a pas eu sa place attend le Noël suivant. Une seule idée par fête, et pas deux jeux de la même fête dans l'année.
- **Actualité** : les recherches Google en hausse en France, aux États-Unis, en Espagne, au Mexique, au Brésil et en Allemagne sont relevées toutes les 6 heures (workflow « Relevé des tendances Google », quelques secondes, aucun abonnement Claude utilisé) et gardées 14 jours. Presque toutes parlent d'actualité, de personnes ou de marques : un filtre retire le plus gros, puis l'agent d'idées ne garde que ce qui évoque un thème joyeux et jouable, sans aucun nom propre (un film de dragons → « des dragons », une Coupe du monde → un tournoi de foot imaginaire). Si rien ne s'y prête, il n'invente rien. Une idée d'actualité est prioritaire pendant 10 jours, puis devient une idée comme les autres.
- `1` par exemple : chaque nuit fabrique au plus 1 jeu de saison ou d'actualité, la fête la plus proche d'abord. S'il n'y en a pas, d'autres idées complètent.
- `0` ou variable supprimée : plus de jeux de saison ni d'actualité ; ceux déjà en attente patientent.
- Vos propres idées passent toujours en premier. Un jeu à la fois multijoueur, 13+ et de saison compte dans chacun des nombres.
- L'onglet **« Stats »** de `/idees` a une colonne « Inspiration » et compare les lancements de ces jeux à ceux des autres.

## Chaque dimanche : un jeu déjà publié est amélioré

Le dimanche vers 14 h (parfois plus tard, selon GitHub), un second programme, **Améliorer un jeu (chaque semaine)**, reprend un jeu en ligne. Il s'occupe de tout, comme vous l'avez choisi le 23 décembre 2026 :

1. Il choisit un jeu **assez joué, plutôt aimé, mais avec un défaut net** d'après les chiffres de vos joueurs : on le quitte dans les premières secondes, on ne relance pas, on s'arrête avant la fin… Jamais un jeu à plusieurs, ni un de vos gros jeux (Marmoria, Terres Cubiques…), ni un jeu déjà repris dans les 6 derniers mois.
2. Un testeur y joue, un développeur le retravaille sans changer son principe, ses niveaux ni son titre, puis tous les contrôles habituels repassent. Un contrôle en plus vérifie que **personne ne perd sa partie** : une sauvegarde de l'ancienne version doit se reprendre avec la nouvelle.
3. Un autre testeur joue aux deux versions **sans savoir laquelle est la nouvelle**. Elle n'est publiée que s'il la préfère clairement. Dans le doute, la version en ligne reste.

Le résultat est noté dans `ameliorations.json`. La variable `FUSION_AUTO` = `non` vaut aussi ici : la pull request attend alors votre accord. Consommation : comprise dans les 25 % de la boucle.

- **Choisir le jeu vous-même** : Actions → **Améliorer un jeu (chaque semaine)** → **Run workflow**, avec le nom du dossier du jeu (ex. `vallee-des-clans`).
- **Arrêter** : même page, menu « … » → **Disable workflow**.
- **Revenir en arrière** : ouvrez la pull request fusionnée, bouton **Revert**, puis fusionnez la pull request que GitHub propose. L'ancienne version revient chez tous les joueurs à leur prochaine visite, avec leur progression.

---

## Proposer une idée depuis mon téléphone

Un formulaire GitHub ajoute l'idée à `idees.json` tout seul, sans ordinateur.

**Une seule fois :** sur github.com, ouvrez le dépôt → **Issues** → **Labels** → **New label**.
Nom : `idee-jeu`, puis **Create label**. Sans cette étiquette, le formulaire ne déclenche rien.

**À chaque idée :**

1. Sur le téléphone (application GitHub ou navigateur) : dépôt → **Issues** → **New issue** → **Nouvelle idée de jeu**.
2. Le titre de la demande devient le titre du jeu. Remplissez le principe, le genre, l'âge et, si vous voulez, 1 ou 2 univers (listes déroulantes : rien d'autre n'est possible ; 3 univers cochés = idée refusée avec un message). Le champ « Compétences travaillées » est facultatif : quelques mots, ajoutés à la description comme simple indication.
3. Cochez « Le fabriquer cette nuit en priorité » pour la placer en tête de la file ; sinon, elle s'ajoute à la fin des idées humaines (toujours avant celles de l'agent).
4. Envoyez. Moins d'une minute plus tard, un commentaire confirme l'ajout et la demande se ferme.

Bon à savoir :

- Rien à écrire pour Google : les textes de la page du jeu (titre et description pour les moteurs de recherche, présentation, règles, compétences, texte de la jaquette) sont rédigés d'après le jeu fini.
- L'âge choisi est rangé dans le champ `ages` de l'idée : le jeu aura exactement cet âge.
- Seules vos demandes (et celles des collaborateurs du dépôt) sont traitées. Les autres restent ouvertes, sans effet.
- Une idée dont le titre existe déjà (idée prévue, idée réalisée ou jeu du site) n'est pas ajoutée.
- Rien ne se passe ? Onglet **Actions** → **Idée de jeu** → cliquez sur le passage en rouge.

### Depuis la page privée `/idees` du site

La page `/idees` (protégée par Cloudflare Access, absente du catalogue et des moteurs de recherche) envoie aussi une idée : titre, genre, **âge** (obligatoire : 4+, 5+, 6+, 7+, 8+, 9+, 10+, 12+ ou 13+, liste `AGES` de `public/taxonomie.js` ; 13+ = jeu pour adolescents, où tout est permis : `CONSIGNES-JEU.md`, section 1), **univers** (facultatif, 2 au plus ; « Autre » seul) et description. Elle crée une demande GitHub avec l'étiquette `idee-perso`. Au passage suivant, la boucle l'ajoute à `idees.json` (avec son âge et ses univers) et la fabrique **avant toutes les autres** ; la demande se ferme avec le lien de la pull request du jeu. Une valeur illisible (âge, univers hors liste) est écartée avec un message, l'idée est gardée.

### Idées des visiteurs (formulaire public)

Les visiteurs proposent des jeux avec le formulaire public du site (`/proposer/`). L'IA les modère, puis vous les acceptez ou les refusez dans l'onglet **« Demandes publiques »** de `/idees`. Une proposition acceptée devient une idée perso (étiquette `idee-perso`, avec le genre, l'âge et les univers choisis en l'acceptant) : la boucle la fabrique au même rang que vos idées de `/idees`. Mode d'emploi : `DEMANDES.md`.

## Faire modifier un jeu déjà publié

Onglet **« Modifier un jeu »** de la page privée `/idees` : choisissez le jeu, décrivez la demande, envoyez. L'IA la classe, modifie le jeu, le vérifie comme la boucle de nuit et le met en ligne si tout est bon. Les bugs et modifications signalés par les visiteurs (formulaire public) suivent le même chemin une fois acceptés dans l'onglet « Demandes publiques ». Mode d'emploi : `DEMANDES.md`.

## Faire corriger un jeu proposé

Quand une pull request de jeu est ouverte (fusion automatique coupée, vérification interrompue, ou jeu proposé par quelqu'un d'autre), vous pouvez demander une correction en commentaire, même depuis le téléphone.

1. Ouvrez la pull request du jeu et écrivez un commentaire qui contient `@claude`, suivi de votre demande.
   Exemple : « @claude les ballons vont trop vite au niveau 1, et ajoute un petit son quand on gagne ».
2. Envoyez. Un 👀 apparaît sur votre commentaire : la demande est prise en compte.
3. Après 10 à 30 minutes, Claude répond avec un résumé des changements, et la correction est ajoutée à la pull request.
4. Pull request de la boucle : elle sera revérifiée au passage suivant (ou tout de suite : **Run workflow** avec **0** jeu).

Bon à savoir :

- Seuls les commentaires des comptes Jamesmax27 et celest27 déclenchent une correction (liste dans `corriger-jeu.yml`). Le compte celest27 doit être collaborateur du dépôt avec l'accès en écriture, sinon Claude refuse la demande.
- Claude ne peut modifier que le dossier du jeu de la pull request. La jaquette automatique est refaite ; une jaquette faite à la main est gardée.
- Si le jeu change (règles, touches, niveaux, écran titre…), ou si vous le demandez, Claude met aussi à jour les textes de la page du jeu dans les 5 langues (`node scripts/i18n-jeu.mjs --meta`, qui pose la date de modification `maj`), puis contrôle le référencement.
- Référencement non conforme : la correction est refusée pour un jeu de la boucle ou un jeu ajouté depuis le 24 octobre 2026 ; pour un jeu plus ancien, elle est ajoutée quand même, avec une ligne ℹ️ (sa page reste seulement hors des moteurs de recherche). Une panne du contrôle ne bloque jamais.
- Si le contrôle qualité échoue encore après 3 essais, rien n'est ajouté : la réponse donne le rapport.
- Une demande à la fois par pull request : la suivante attend la fin de la précédente.
- Comme la boucle de nuit, chaque correction consomme votre abonnement Claude.

## Commandes utiles

| Je veux… | Je fais… |
| --- | --- |
| Proposer une idée depuis mon téléphone | Issues → New issue → Nouvelle idée de jeu |
| Ajouter, retirer ou réordonner des idées | Modifier `idees.json`, puis Commit + Push |
| Retenter une idée mise de côté | Dans `idees.json`, remplacer `"essais": 3` par `"essais": 0` |
| Lancer la boucle sans attendre la nuit | Actions → Créer des jeux (boucle de nuit) → Run workflow (1 à 5 jeux) |
| Revérifier les pull requests en attente | Actions → Créer des jeux (boucle de nuit) → Run workflow → 0 jeu |
| Faire corriger un jeu proposé | Commentaire « @claude … » dans sa pull request |
| Couper la fusion automatique | Variable `FUSION_AUTO` = `non` (voir plus haut) |
| Fixer le nombre de jeux multijoueurs par nuit | Variable `MULTI_BOUCLE` = `0` à `2` (voir plus haut) |
| Essayer un jeu multijoueur sans toucher à la variable | Actions → Créer des jeux (boucle de nuit) → Run workflow → 1 jeu, multijoueurs = 1 |
| Fixer le nombre de jeux 13+ par nuit | Variable `ADOS_BOUCLE` = `0` à `2` (voir plus haut) |
| Fixer le nombre de jeux de saison ou d'actualité par nuit | Variable `TENDANCES_BOUCLE` = `0` à `2` (voir plus haut) |
| Ajouter ou retirer une fête | Modifier `calendrier-saisons.json`, puis Commit + Push |
| Changer la part de l'abonnement que la boucle peut utiliser | Variable `QUOTA_BOUCLE` = un nombre de `1` à `100` (25 par défaut : 25 % de la semaine) |
| Changer de modèle ou de niveau de réflexion | Variables `MODELE_BOUCLE` (ex. `claude-opus-5-6`) et `EFFORT_BOUCLE` (`low`, `medium`, `high`, `xhigh`, `max`) ; absentes : Opus 5.6 et `xhigh` |
| Voir ce que la boucle a consommé | Résumé du passage (onglet Actions), tableau « Quota Claude » |
| Faire améliorer un jeu publié | Actions → Améliorer un jeu (chaque semaine) → Run workflow, avec le nom de son dossier (ou rien : elle choisit) |
| Mettre la boucle en pause | Actions → Créer des jeux (boucle de nuit) → menu « … » → **Disable workflow** |
| Comprendre un échec | Actions → cliquer sur le passage en rouge → lire l'étape en échec |
| Vérifier `idees.json` sur mon PC | `npm run idees` |
| Contrôler un jeu sur mon PC | `npm run check` (ou `npm run check -- mon-jeu`) |
| Voir un jeu joué au hasard, avec captures | `npm run check -- --jouer mon-jeu` (captures dans `captures/mon-jeu/`) |
| Contrôler les textes de la page d'un jeu | `npm run seo-textes -- mon-jeu` (sans rien construire ; `npm run seo-textes -- --categories` pour les pages de catégories) |
| Contrôler le référencement de tout le site | `npm run seo` (construit le site, puis contrôle toutes les pages, le sitemap et robots.txt) ; `npm run seo -- mon-jeu` : seules les erreurs de ce jeu bloquent |
| Contrôler le site en ligne | `node scripts/verifier-seo.mjs --en-ligne` (ajoute des contrôles sur https://freemicrogames.com/) |

## Bon à savoir

- **Consommation** : la boucle peut utiliser jusqu'à **25 % de la limite de la semaine** de votre abonnement Claude (votre choix du 23 décembre 2026 ; variable `QUOTA_BOUCLE` pour le changer). Chaque passage mesure ce que ses agents ont consommé et l'écrit dans son résumé (tableau « Quota Claude »). Quand la part de la semaine est atteinte, les nuits suivantes font 1 jeu, puis aucun, jusqu'à ce que la place se libère ; même chose si tout votre compte dépasse 93 % de la semaine. Un lancement à la main passe toujours. Si la limite de l'abonnement coupe un agent en route, rien n'est perdu : les idées reviennent en attente et les vérifications sont reprises au passage suivant.
- **Minutes GitHub** : gratuites et illimitées pour un dépôt public ; pour un dépôt privé, le quota mensuel du compte s'applique (Settings → Billing).
- **Publications Cloudflare** : chaque jeu fusionné déclenche une publication du site (500 par mois avec l'offre gratuite, soit environ 10 par nuit au maximum ici). Les mises à jour de la file d'idées n'en déclenchent pas (`[CF-Pages-Skip]` dans leur message).
- **Heure** : lignes `cron` de `boucle-de-nuit.yml`, en heure UTC (`0 0` = 1 h à Paris l'hiver). GitHub démarre parfois les tâches planifiées avec un peu de retard.
- **Sécurité** : les agents du concours d'idées ne peuvent écrire que leur liste ou leur avis, contrôlés ensuite (genre et univers dans les listes fermées, doublons, longueur). Les agents créateurs (et ceux qui réparent un jeu refusé, avec les mêmes droits) ne peuvent que lire, écrire des fichiers et lancer le robot et les contrôles (traductions, référencement) : un garde-fou refuse tout ce qui sort du dossier du nouveau jeu. Le relecteur ne peut que lire et écrire son verdict. Seule la boucle fusionne, et seulement une pull request qui ajoute un seul nouveau jeu sans toucher au reste.
- **Jeton** : il expire au bout d'un an. Refaites alors les étapes 2 et 3 de la mise en place.
