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
};
