# Les ateliers : image et son

Trois fichiers communs (dossier `moteurs/`) donnent d'avance ce qui prend des heures à bien régler : lumière, ombres, matières, décors, personnages expressifs, particules, caméra, secousse, bruitages, musique. Ils ne décident **rien** du jeu. Ce temps gagné va au geste, aux niveaux et à ce que ton jeu a d'unique.

```
node scripts/moteurs-jeu.mjs <id> 3d son     3D (Three.js compris, 700 Ko) et sons
node scripts/moteurs-jeu.mjs <id> 2d son     2D sur canvas (50 Ko) et sons
node scripts/moteurs-jeu.mjs <id>            remet à jour, dit à quelles lignes commence ton code
```

À lancer une fois le squelette d'`index.html` écrit. L'outil recopie les blocs `jel-three`, `jel-3d`, `jel-2d`, `jel-son` dans la page, avant ton code : ne les écris pas, ne les modifie pas, **ne les lis pas** (une ligne de Three.js fait 600 Ko) ; avec `Read`, donne toujours les lignes de ton code. Tout ce qu'il faut savoir est ici.

## 1. Choisir

| Le jeu | Atelier |
| --- | --- |
| Un monde où l'on se déplace, conduit, glisse, vise, lance, démolit, construit ; une arène ; une profondeur qui compte dans le geste | **3D** |
| Vue de côté ou de dessus, puzzle, dessin, cartes, mots, rythme ; tout ce qui se lit à plat | **2D** |
| Un style qui se fabrique autrement (papier découpé, pixels, dessin au trait, ombres chinoises…) | tes propres dessins, avec `son` |

La 3D n'est pas un gage de qualité : elle vaut le coup quand la profondeur sert le geste. Les deux ateliers sont faits pour de **grands** personnages, une scène remplie, une lumière franche.

**Ne livre pas les réglages d'usine.** Le testeur et le relecteur voient passer tous les jeux : deux jeux avec le même œuf orange sur la même île se ressemblent, et la note de beauté descend. Change l'ambiance (`{ base: 'soir', haut: …, horizon: … }`), les proportions, les couleurs, le décor ; fabrique toi-même le héros et les deux ou trois objets que l'on regarde le plus, avec les formes et `fusion` (3D) ou `volume` et tes tracés (2D). `creature` convient à un héros tout rond ou aux seconds rôles : ajoute-lui ce qui le rend unique (sac, écharpe, coiffe, ailes).

## 2. Ce qui vaut pour les deux

- **Le jeu d'un côté, l'image de l'autre.** Une fonction `avancer(dt)` ne contient que les règles (positions, chocs, score) ; l'image lit cet état. Le joueur automatique (`docs/boucle/exigences.md`, section 3) et l'outil d'essai s'en servent, et les règles ne dépendent pas de la puissance de l'appareil. `dt` est en secondes, 0,05 au plus.
- `M.boucle(fn)` appelle `fn(dt, t)` à chaque image (en 2D : `fn(dt, t, c)`). `M.pause(true)` arrête le temps, l'image reste. `M.figer(ms)` : arrêt sur image au moment d'un choc (40 à 90 ms). `M.ralenti(0.3, 0.6)` : 0,6 s à 30 % de la vitesse. `M.secouer(0 à 1)`. `M.alerte(0 à 1, couleur)` : bords teintés quand ça va mal.
- **Un coup qui se sent** = tout à la fois : `figer(60)` + `secouer(0.4)` + `eclats(…)` + `choc()` du personnage + un son. Garde le plus fort pour le plus rare.
- Outils : `J.borne(x, a, b)`, `J.melange(a, b, f)`, `J.vers(actuel, but, vitesse, dt)` (approche douce, à employer partout où une valeur en suit une autre), `J.hasard(graine)` → fonction de 0 à 1 (toujours elle pour bâtir un niveau : le même à chaque essai), `J.bruit`, `J.relief`, `J.teinte(a, b, f)`, `J.eclaircir(couleur, -1 à 1)`.
- Ambiances (mêmes noms en 2D et en 3D) : `jour`, `matin`, `soir`, `nuit`, `neige`, `desert`, `orage`, `grotte`, `horreur`, `espace`, `neon`, `bonbon`, `ocean`, `abysses`.
- Éclats (mêmes noms) : `poussiere`, `fumee`, `etincelles`, `etoiles`, `confettis`, `feu`, `explosion`, `eau`, `bulles`, `coeurs`, `feuilles`, `plumes`, `neige`, `debris`, `eclairs`, `magie`, `soin`. Options : `n`, `couleur` ou `couleurs`, `force`, `taille`, `vie`.
- Dans l'air (`M.air`) : `neige`, `pluie`, `poussiere`, `petales`, `cendres`, `lucioles`, `bulles`.
- Humeurs d'une `creature` : `calme`, `joie`, `peur`, `surprise`, `colere`, `triste`, `effort`, `dort`, `ko`. `JEL_SON.voix(humeur, { h })` fait le petit cri qui va avec.
- Les textes à l'écran (score, boutons, consignes) restent en HTML par-dessus la toile, avec `t('cle')`. `M.flotte('+10', …)` sert aux petits mots qui s'envolent.
- Affiche et images du jeu : la finesse maximale est prise toute seule. Pose la scène, puis `M.dessiner()`.

## 3. Atelier 3D (`JEL_3D`, `THREE`)

Unité : le mètre ; un personnage mesure 1 environ. `y` monte, le personnage regarde vers `+z`.

```js exemple-3d
const J = JEL_3D, M = J.monde({ ambiance: 'ocean', ombres: 12 });   // null si l'appareil n'a pas la 3D : dis-le au joueur
const hauteur = (x, z) => 1 - Math.pow(Math.hypot(x, z) / 9, 4) * 1.6 + (J.relief(x * 0.25, z * 0.25, 3) - 0.5);
const alea = J.hasard(5);
const autour = (r0, r1, tour = 6.28) => { const a = -alea() * tour, r = r0 + alea() * (r1 - r0), x = Math.cos(a) * r, z = Math.sin(a) * r; return { x, y: hauteur(x, z) - 0.05, z, cap: alea() * 6, taille: 0.8 + alea() * 0.5 }; };
// Décor : un dessin par sorte d'objet, quel que soit leur nombre.
M.scene.add(J.sol({ largeur: 34, hauteur, teinte: (x, z, y) => (y < 0.3 ? 0xf6dc9a : J.teinte(0x5fb548, 0x9fdc66, J.relief(x * 0.5, z * 0.5, 3))) }), J.eau({ largeur: 300 }));
M.scene.add(J.semer(J.modeles.palmier(), J.matiere(0xffffff, { vertexColors: true, vent: 0.05 }), () => autour(4.8, 7, 3.14), 9));   // arbres et rochers au fond, jamais entre la caméra et le héros
M.scene.add(J.semer(J.modeles.rocher({ mousse: 0x7cc35a }), null, () => autour(5, 8.4, 3.14), 9), J.herbe(700, () => autour(1, 6.4)));
// Héros : un personnage de l'atelier, plus un sac à dos fait pour ce jeu.
const heros = J.creature({ corps: 'oeuf', couleur: 0xff8a4c, oreilles: 'rondes', queue: true, chapeau: 'casque', accent: 0x3fb8ff });
const sac = J.objet(J.fusion([[J.formes.boite(0.5, 0.5, 0.26, 0.1), [0, 0, 0], 0x7a4fd0], [J.formes.boite(0.34, 0.2, 0.1, 0.05), [0, -0.08, -0.16], 0x9f78f0]]), null, { p: [0, 0.55, -0.42] });
heros.objet.add(sac); M.scene.add(heros.objet);
const pieces = [0, 1, 2, 3, 4].map((i) => { const a = i * 1.257, p = J.objet(J.modeles.piece(), J.matiere(0xffffff, { vertexColors: true, aspect: 'metal' })); p.position.set(Math.cos(a) * 3, hauteur(Math.cos(a) * 3, Math.sin(a) * 3) + 0.2, Math.sin(a) * 3); M.scene.add(p); return p; });
M.suivre(heros, { distance: 4.6, hauteur: 3, regard: 0.7, largeur: 3.6 }).air('petales');
// Règles : aucune ligne d'image ici.
const etat = { x: 0, z: 0, cap: 0, vx: 0, vz: 0, prises: 0 };
let but = null, gagnee = -1;
function avancer(dt) {
  const dx = but ? but.x - etat.x : 0, dz = but ? but.z - etat.z : 0, d = Math.hypot(dx, dz), v = d > 0.15 ? 3.4 : 0;
  etat.vx = J.vers(etat.vx, d ? dx / d * v : 0, 9, dt); etat.vz = J.vers(etat.vz, d ? dz / d * v : 0, 9, dt);
  etat.x += etat.vx * dt; etat.z += etat.vz * dt;
  const r = Math.hypot(etat.x, etat.z); if (r > 4.4) { etat.x *= 4.4 / r; etat.z *= 4.4 / r; }   // il ne quitte pas l'île
  if (v) etat.cap = J.versAngle(etat.cap, Math.atan2(dx, dz), 10, dt);
  gagnee = pieces.findIndex((p) => p.visible && Math.hypot(p.position.x - etat.x, p.position.z - etat.z) < 0.7);
}
M.toile.addEventListener('pointerdown', (e) => { but = M.auSol(e.clientX, e.clientY, 1); if (but) M.onde(but, { rayon: 0.9 }); });
M.boucle((dt, t) => {
  avancer(dt);
  heros.objet.position.set(etat.x, hauteur(etat.x, etat.z), etat.z); heros.objet.rotation.y = etat.cap;
  heros.anime(dt, { vitesse: Math.hypot(etat.vx, etat.vz) / 3.4 });
  pieces.forEach((p, i) => { p.rotation.y = t * 2 + i; });
  if (gagnee >= 0) { const p = pieces[gagnee]; p.visible = false; etat.prises++; M.eclats('etoiles', p).onde(p, { couleur: 0xffe08a }).flotte('+10', p, { couleur: '#ffe45c' }).elan(0.25); heros.humeur('joie').choc(0.6); JEL_SON.jouer('combo', { n: etat.prises }); }
});
M.prechauffer();
```

**Monde** : `J.monde({ dans, ambiance, champ: 42, ombres })` ; `ombres` = demi-largeur couverte par les ombres (petite = nettes). `M.scene`, `M.camera`, `M.largeur`, `M.hauteur`, `M.temps`, `M.ambiance(nom ou objet)`, `M.retirer(objet)` (vide un niveau et rend sa mémoire), `M.prechauffer()` (une fois la scène bâtie, évite un arrêt en pleine partie).

**Caméra** : `M.suivre(objet, { distance, hauteur, regard, derriere: true, avance, largeur, souple })` pour un héros ou un véhicule (`derriere` : dans son dos ; `largeur` : mètres toujours visibles en largeur, à régler sur l'écran droit du téléphone : 3 à 5 pour un héros à pied, pas plus) ; rien de haut entre la caméra et lui ; `M.cadre({ centre: [x, y, z], boite: [l, h, p], angle: 50, cap, marges: { haut, bas, cote } })` pour une arène ou un plateau : la boîte tient toujours entière, droit ou couché ; `M.libre()` pour la mener toi-même ; `M.elan(0.5)` élargit le champ d'un coup (turbo) ; `M.champ(degrés)`.

**Doigt** : `M.auSol(clientX, clientY, y)` → point du sol, `M.auMur(…, z)`, `M.touche(clientX, clientY, [objets])` → `{ objet, point, numero }`, `M.ecran([x, y, z])` → pixels.

**Matières** : `J.matiere(couleur, { aspect, vent, rebord, plate, map, vertexColors })`, `aspect` : `mat`, `doux` (peau, pâte à modeler), `brillant` (jouet verni), `metal`, `verre`, `glace`, `lumineux` (brille vraiment, `force: 2`). `J.toile(256, (ctx, taille) => …, { repete: [4, 4] })` peint une image à donner à `map`.

**Formes** (`J.formes`) : `boite(l, h, p, arrondi)`, `boule(r)`, `capsule(r, longueur)`, `cylindre(rBas, rHaut, h)`, `oeuf(r, haut, pointe)`, `etoile(r)`, `coeur(r)`, `gemme(r)`, `tube([[x, y, z]…], r)`, `galet(r, graine)`. Toujours arrondies : une arête vive fait « maquette ». `J.deformer(forme, (v) => { … })` tord les sommets.

**Objets** : `J.fusion([[forme, place, teinte], …])` réunit des formes en un seul dessin ; `place` : `[x, y, z]` ou `{ p, r, e }` (position, rotation, échelle) ; `teinte` : couleur, ou `J.degrade(bas, haut, y0, y1)`. `J.objet(forme, matière, { p })` en fait un objet qui porte une ombre. `J.semer(forme, matière, places, n)` en pose des centaines en un dessin.

**Modèles** (`J.modeles`, posés sur `y = 0`, option `teinte`) : `sapin`, `arbre`, `palmier`, `buisson`, `rocher`, `cristal`, `champignon`, `cactus`, `fleur`, `nuage`, `caisse`, `tonneau`, `maison`, `piece`. `J.sol({ largeur, profondeur, detail, hauteur(x, z), teinte })`, `J.eau({ largeur, teinte, fond })`, `J.herbe(n, (i, hasard) => place)`.

**Personnages** : `J.creature({ corps: 'oeuf'|'haricot'|'boule'|'cube'|'goutte', couleur, ventre, oreilles: 'rondes'|'pointues'|'longues'|'cornes'|'antennes', chapeau: 'casque'|'couronne'|'pointu'|'haut', accent, yeux: 1 à 3, bras, pieds, queue, aspect })` → `.objet`, `.anime(dt, { vitesse: 0 à 1.6, air, effort })` à chaque image, `.humeur(nom)`, `.regarder(x, y)`, `.choc(1)` (écrasement), `.main(1 ou -1)` (pour lui faire tenir un objet).

**Effets** : `M.eclats(nom, position, options)`, `M.onde(position, { rayon, couleur })`, `M.trainee(objet, { couleur, largeur, y })` → `.finir()`, `M.flotte(texte, position, { couleur, taille })` (`taille` : 1 = normal, 1.5 = une fois et demie plus grand), `M.air(nom)`. Une position : `[x, y, z]`, un `Vector3` ou un objet.

**Vitesse** : 120 dessins (`draw calls`) au plus, 150 000 triangles au plus ; tout ce qui se répète passe par `semer`, tout ce qui ne bouge pas par `fusion`. Pas de lumière en plus du soleil (une ou deux `PointLight` sans ombre au plus) : `lumineux` et le halo suffisent. Ne crée ni forme, ni matière, ni `Vector3` dans la boucle : prépare une réserve et sers-t'en (`visible = false`). L'atelier baisse seul la finesse sur un appareil lent, à commencer par le rendu sans carte graphique du robot : ses captures montrent la qualité la plus basse, celles d'`essai-jeu.mjs`, l'affiche et les images du jeu la meilleure.

## 4. Atelier 2D (`JEL_2D`)

`M.l`, `M.h` : l'écran en pixels ; `M.u` : 1 % du petit côté. **Toutes** les tailles en `M.u` : le jeu tient alors sur tous les écrans.

```js exemple-2d
const J = JEL_2D, M = J.monde({ ambiance: 'soir' }), alea = J.hasard(4);
const heros = J.creature({ corps: 'haricot', couleur: '#6ad06a', oreilles: 'antennes', chapeau: 'casque', accent: '#ffb03a' });
const etat = { x: 0, y: 0, vy: 0, sol: true, prises: 0 };
const etoiles = Array.from({ length: 40 }, (_, i) => ({ x: 60 + i * 34 + alea() * 12, y: 14 + alea() * 16, prise: false }));   // en unités
// Un objet fait pour ce jeu, dessiné une fois puis gardé en image : c'est ce qui rend l'atelier rapide.
let imEtoile = null;
const etoile = () => imEtoile || (imEtoile = J.image(14 * M.u, 14 * M.u, (c, l) => J.volume(c, J.traces.etoile(l / 2, l / 2, l * 0.4), '#ffd23c', { x: l / 2, y: l / 2, r: l * 0.4, aspect: 'brillant' })));
M.quandTaille = () => { imEtoile = null; };
function avancer(dt) {
  etat.x += 46 * dt; etat.vy -= 230 * dt; etat.y += etat.vy * dt;
  const avant = etat.sol; etat.sol = etat.y <= 0; if (etat.sol) { etat.y = 0; etat.vy = 0; }
  return { atterri: etat.sol && !avant, prise: etoiles.find((e) => !e.prise && Math.hypot(e.x - etat.x, e.y - etat.y - 9) < 10) };
}
M.toile.addEventListener('pointerdown', () => { if (etat.sol) { etat.vy = 96; heros.choc(-1); JEL_SON.jouer('saut'); } });
M.boucle((dt, t, c) => {
  const u = M.u, sol = M.h * 0.74, px = M.l * 0.3, x0 = etat.x * u - px, r = avancer(dt), py = sol - etat.y * u;
  M.fond({ x: x0 * 0.4, horizon: 0.74, relief: 'montagnes' }); M.sol(sol, { x: x0 });
  for (const e of etoiles) if (!e.prise) { const x = e.x * u - x0, y = sol - e.y * u + Math.sin(t * 3 + e.x) * u; if (x > -60 && x < M.l + 60) { J.lueur(c, x, y, 12 * u, '#ffd23c', 0.35); c.drawImage(etoile(), x - 7 * u, y - 7 * u, 14 * u, 14 * u); } }
  heros.maj(dt, { vitesse: etat.sol ? 1 : 0, air: !etat.sol }); heros.dessiner(c, px, py, 24 * u);
  if (r.atterri) { heros.choc(1); M.eclats('poussiere', px, sol).secouer(0.12); JEL_SON.jouer('atterrit'); }
  if (r.prise) { r.prise.prise = true; etat.prises++; heros.humeur('joie'); M.eclats('etoiles', px, py - 16 * u).flotte('+10', px, py - 28 * u, { couleur: '#ffe45c' }); JEL_SON.jouer('combo', { n: etat.prises }); }
  M.effets(); M.air('petales', x0 * 0.2);
});
```

**Décor** : `M.fond({ x, horizon: 0 à 1, relief: 'collines'|'montagnes'|'foret'|'ville'|'roches' })` peint le ciel et trois plans qui défilent ; `M.sol(y, { x, haut, bas, brins })` ; `M.obscurite(0 à 0.85, [{ x, y, r, couleur }])` : nuit percée de lumières. **Volumes** : `J.volume(c, tracé, couleur, { x, y, r, ry, aspect, contour, reflet })` donne lumière, contour et reflet à n'importe quel tracé (`(c) => { c.moveTo… }` ou `J.traces.boite, rond, etoile, coeur, goutte, gemme, tache`) ; `aspect` : `mat`, `brillant`, `metal`, `lumineux`. `J.lueur(c, x, y, r, couleur, force)`, `J.ombre(c, x, y, l, h)` sous tout ce qui est posé. `J.image(l, h, (c, l, h) => …)` : dessin gardé. `J.ressort()` : écrasement (`choc`, `maj(dt)`, `.x`, `.y`). `J.courbes` : `entre`, `sortie`, `depart`, `elastique`, `depasse`, `rebond`.

**Caméra** : `M.suivre(x, y, dt, { zoom })`, puis `M.debut()` … `M.fin()` autour de ce qui est dans le monde ; `M.versMonde(clientX, clientY)`. **Effets** : `M.eclats(nom, x, y, options)`, `M.onde(x, y, { rayon, couleur })`, `M.flotte(…)`, `const tr = M.trainee({ couleur, largeur })` puis `tr.ajouter(x, y)` ; ils se dessinent là où tu appelles `M.effets()`. `M.dessus = (c, t) => …` : ce qui ne tremble pas. `M.texte(mot, x, y, taille, couleur)`.

**Vitesse** : `volume` et les dégradés coûtent cher. Tout ce qui est dessiné plus de dix fois, ou qui ne change pas de forme, passe par `J.image`.

## 5. Sons et musique (`JEL_SON`)

Rien à démarrer : le premier geste du joueur suffit, et le son se coupe quand la page est cachée.

- `JEL_SON.jouer('nom', { h: hauteur, v: volume })`. **Interface** : `clic`, `valider`, `retour`, `pop`, `compte`, `partez`, `tic`, `erreur`, `alerte`. **Récompense** : `piece`, `gemme`, `etoile`, `bonus`, `soin`, `combo` (`{ n }` : monte à chaque réussite d'affilée), `caisse`, `niveau`, `victoire`, `defaite`, `rate`, `foule`. **Mouvement** : `saut`, `doubleSaut`, `atterrit`, `pas`, `glisse`, `ressort`, `lance`, `tire` (élastique), `turbo`. **Chocs** : `coup`, `rebond`, `bois`, `pierre`, `metal`, `verre`, `craque`, `casse`, `explosion`, `degat`, `ecrase`. **Objets** : `tir`, `laser`, `canon`, `recharge`, `magie`, `teleporte`, `porte`, `engrenage`, `construit`, `pose`, `cloche`, `sirene`, `klaxon`. **Éléments** : `goutte`, `bulle`, `plouf`, `feu`, `souffle`. **Peur** : `coeur`, `grogne`, `murmure`, `frisson`, `grince`, `surgit`.
- Varie `h` selon la taille ou la vitesse (gros = 0.6, petit = 1.5) : un même son dix fois de suite lasse.
- `const b = JEL_SON.boucle('moteur', { v: 0 }); b.regler({ h: 1 + vitesse, v: 0.6 }); b.arreter();` : `moteur`, `electrique`, `helice`, `roule`, `glisse`, `vent`, `pluie`, `feu`, `eau`, `laser`, `menace`, `alarme`.
- `JEL_SON.voix('joie', { h: 1.4 })` : petit cri d'un personnage.
- `JEL_SON.musique('aventure', { graine: 12 })` : `joyeux`, `aventure`, `epique`, `course`, `combat`, `neon`, `fete`, `malice`, `calme`, `nature`, `espace`, `ocean`, `mystere`, `horreur`, `traque`. La `graine` compose un air propre à **ton** jeu : choisis-en une au hasard. Une musique au menu, une autre en jeu ; `JEL_SON.intensite(0 à 1)` ajoute ou retire des instruments selon la tension ; `JEL_SON.feutrer(true)` pendant la pause ; `musique(null)` l'arrête.
- `JEL_SON.regler({ son: true, musique: false })` : les deux boutons obligatoires, gardés dans `JEL_SAVE`. `JEL_SON.ajouter('miaou', (o, s) => { s.note({ type: 'triangle', f: 700 * o.h, f2: 420 * o.h, d: 0.3, v: 0.25 }); s.bruit({ d: 0.1, v: 0.1, filtre: 'highpass', coupe: 3000 }); })` pour un bruit à toi.
