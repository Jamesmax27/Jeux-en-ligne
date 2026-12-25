# Musique d'Arène du Vide

- `cinematique.mp3` : musique de la cinématique d'ouverture (épopée spatiale en ré mineur, 36 s),
  composée pour le jeu et calculée par le code (aucun échantillon ni morceau extérieur).
  Partition et instruments : `outils/cine-partition.js` ; fichier refait par
  `node sources/arene-du-vide/outils/cine-musique.mjs` (Edge et ffmpeg, outil local), puis
  `node sources/arene-du-vide/assembler.mjs`, qui le recopie en base64 dans le bloc `av-musique` du jeu.
- Le jeu le décode au lancement du film et le joue d'un bloc (`jeu/86-cinematique.js`, `CINE_MUSIQUE`).
