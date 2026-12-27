// ==========================================================================
// Jeux repris : ce qui a été décidé pour chacun, avec ses notes avant et après.
// Lu par functions/_analyse.js (onglet « Analyse » de la page privée /idees).
// Ce fichier n'exporte aucun onRequest… : il ne crée aucune adresse, et le site
// ne le sert jamais.
//
// Une ligne par jeu repris :
//   '<id>': { le: 'AAAA-MM-JJ', verdict: 'garde' | 'refait' | 'retire',
//             avant: [plaisir, beauté], apres: [plaisir, beauté] | null, raison: 'une phrase' },
//
// Le dépôt est public : aucun chiffre de fréquentation ici, ni le fait qu'un jeu
// soit peu joué. La raison parle du jeu lui-même.
// ==========================================================================

export const REPRISES = {
  "anneaux-de-la-fete-foraine": {"le":"2026-12-26","verdict":"refait","avant":[6,6],"apres":[8,8.5],"raison":"On lance dès la première seconde et chaque peluche libérée saute de joie ; girafe, bulles et anneau géant obligent à choisir sa cible. Avant, il fallait lire un panneau à chaque stand, et le vent trompait la visée."},
  "bonds-de-lunette": {"le":"2026-12-26","verdict":"refait","avant":[7,6],"apres":[8,8.5],"raison":"On tire, on lâche, la lune visée se réveille : un bond toutes les trois secondes, avec des rebonds et des rattrapages en plein vol. Avant, trois pages à valider, puis de longues marches autour des lunes."},
  "armee-des-gribouilles": {"le":"2026-12-26","verdict":"refait","avant":[4,4.5],"apres":[8,8],"raison":"Chaque lancer est un choix : quel héros, quel angle, quand toucher. Avant, on achetait des héros puis on regardait le combat sans rien faire."},
  "apprenti-des-grandes-inventions": {"le":"2026-12-26","verdict":"refait","avant":[6.5,5.5],"apres":[7.5,8],"raison":"Une roue reliée tourne dès qu'on la pose, l'invention prend vie et les écrous d'or donnent un vrai choix de trajet. L'ancien puzzle restait figé jusqu'à l'essai."},
  "bataille-des-coffres-pirates": {"le":"2026-12-26","verdict":"refait","avant":[6.5,5.5],"apres":[7.5,8],"raison":"À chaque tour, on choisit son pirate et sa corde, et les pouvoirs renversent la partie. L'ancien duel de cartes commençait par une page de règles et laissait trop de place à la chance."},
  "ballons-des-lettres": {"le":"2026-12-26","verdict":"refait","avant":[4.5,4.5],"apres":[7.5,8],"raison":"On choisit quel groupe de ballons éclater, un animal sort de la haie et les niveaux changent (vent, nuit, dragon). Avant, on touchait la lettre annoncée pendant une minute, sans niveau ni choix."},
  "atelier-des-fusees-en-couleurs": {"le":"2026-12-26","verdict":"refait","avant":[6.5,5.5],"apres":[7.5,8],"raison":"Chaque étage de la fusée est une vie et un pouvoir : quand le brûler, dans quel ordre l'empiler ? Avant, on cochait une liste, puis le vol était lent et vide."},
  "derapages-dans-la-nuit-neon": {"le":"2026-12-26","verdict":"garde","avant":[7,6.5],"apres":null,"raison":"Geste clair, rythme agréable et de vraies nouveautés au fil des circuits."},
  "grand-tour-des-planetes": {"le":"2026-12-26","verdict":"retire","avant":[5.5,5],"apres":null,"raison":"Leçon claire et bienveillante, mais on range toujours les huit planètes dans le même ordre : une fois l'ordre connu, il n'y a plus rien à décider."},
  "collier-magique": {"le":"2026-12-26","verdict":"retire","avant":[4.5,4.5],"apres":null,"raison":"Clair et doux, mais le même geste du premier au dernier collier : compléter une suite de perles reste un exercice, sans rien à décider."},
  "caves-de-brumefer": {"le":"2026-12-27","verdict":"refait","avant":[6,5],"apres":[8,8.5],"raison":"Un trait du doigt lance le lutin à travers les ennemis, et l'endroit où finir sa course compte à chaque tour ; on relance aussitôt. Avant, l'exploration se faisait case par case, dans des salles sombres."},
  "clic-rapide-animaux": {"le":"2026-12-27","verdict":"refait","avant":[6,6],"apres":[8,8.5],"raison":"L'animal chatouillé s'envole en riant et on choisit sans cesse : le rattraper en l'air ou en lancer un autre. Fou rire, crapaud géant et ours qui se cache donnent envie de relancer. Avant, taper partout sans regarder suffisait pour gagner."},
  "commandes-du-petit-bistrot": {"le":"2026-12-27","verdict":"refait","avant":[5.5,6],"apres":[8,8.5],"raison":"On choisit combien de clients écouter avant de servir : plus on en retient, plus ça rapporte. Chaque plat lancé fait réagir le client et les règles changent souvent. Avant, on lisait des fiches, puis on attendait à chaque client avant de recopier sa liste."},
  "grande-parade-des-dinosaures": {"le":"2026-12-27","verdict":"refait","avant":[6.5,6],"apres":[8,8.5],"raison":"On apprend en frappant, toute la parade saute ou tombe, et l'on choisit : chemin doré ou tranquille, volcan au bon moment. Avant, un jeu de rythme juste et varié, mais qui ouvrait sur des pages de texte et bougeait peu."},
  "constellations-de-lettres": {"le":"2026-12-27","verdict":"refait","avant":[6,5.5],"apres":[8,8],"raison":"On guide Zou de lettre en lettre : il faut choisir son chemin, encercler le voleur de lettre, et chaque mot éveille un ami géant dans le ciel. Avant, on touchait des ronds dans l'ordre sur un fond presque vide."},
  "chorale-des-grenouilles": {"le":"2026-12-27","verdict":"refait","avant":[6.5,6],"apres":[7.5,8],"raison":"On garde le doigt sur une grenouille, sa gorge gonfle, et il faut choisir : relâcher maintenant ou attendre un second groupe de lucioles. Les niveaux changent vraiment la façon de jouer. L’ancienne version était un jeu de rythme juste mais classique, avec le même décor partout."},
  "chateaux-de-sable-contre-la-maree": {"le":"2026-12-27","verdict":"refait","avant":[6,5],"apres":[7.5,8],"raison":"On modèle maintenant le sable au doigt et l'eau se redessine en direct : chaque vague oblige à renforcer, creuser et réparer. Avant, trois murs collés au donjon suffisaient souvent, puis on attendait."},
  "faille-aux-mille-mains": {"le":"2026-12-27","verdict":"refait","avant":[6.5,5.5],"apres":[7.5,8],"raison":"On tombe en tenant ses amis par la main : à chaque main qui jaillit, il faut choisir entre sauver un prisonnier, freiner ou éblouir. Avant, une esquive honnête, mais petite, grise et trop sombre à la fin."},
  "les-poissons-qui-bougent": {"le":"2026-12-27","verdict":"retire","avant":[6,5],"apres":null,"raison":"Clair, avec de bonnes surprises (mémoire, miroir, brume), mais on recopie presque toujours une rangée visible, poisson par poisson, sans rien décider. Le décor reste le même du premier au dernier niveau, et les poissons deviennent minuscules quand il faut distinguer leurs motifs."},
  "grande-tablee-de-la-recolte": {"le":"2026-12-27","verdict":"retire","avant":[4.5,6],"apres":null,"raison":"On recopie un modèle case par case : une seule bonne réponse, aucun choix à faire. Même très bien réalisé, cela resterait un exercice. De plus, l'écran de victoire montre toujours trois étoiles grises et un score de 0."},
};
