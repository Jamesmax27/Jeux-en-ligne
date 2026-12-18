-- ==========================================================================
-- Nouveautés (bannière de l'accueil) — RÉFÉRENCE : cette instruction est lancée
-- automatiquement par preparerTablesProfil (functions/_profil.js) à la première
-- requête ; rien à lancer à la main. Base D1 « jeux-votes ».
-- Docs : docs/cadrage-fidelisation.md, section 14.15 ; réglages : bloc
-- « Nouveautés » de public/profil-reglages.js ; serveur : functions/_nouveautes.js ;
-- écriture : onglet « Nouveautés » de la page privée /idees (functions/api/idees.js) ;
-- affichage : public/nouveautes.js.
--
-- Une ligne par nouveauté écrite par le propriétaire. Aucune donnée sur les
-- joueurs : ce qu'un joueur a vu ou fermé reste sur son appareil (fmg-nouveautes).
--   textes        JSON { fr: { titre, texte, details }, en: {…}, es, pt, de }
--   cible         'tous' | 'sans-pseudo' | 'avec-pseudo'
--   action        'aucune' | 'pseudo' | 'classement' | 'profil' | 'amis' | 'code' | 'multijoueur' | 'proposer'
--   rappel_jours  croix : la bannière revient au bout de N jours (0 : jamais)
--   debut, fin    millisecondes ; fin NULL : sans fin
--   active        0 : retirée (gardée dans la liste de /idees)
-- ==========================================================================

CREATE TABLE IF NOT EXISTS nouveautes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, textes TEXT NOT NULL, cible TEXT NOT NULL, action TEXT NOT NULL,
  rappel_jours INTEGER NOT NULL DEFAULT 0, debut INTEGER NOT NULL, fin INTEGER, active INTEGER NOT NULL DEFAULT 1,
  cree_le INTEGER NOT NULL, maj_le INTEGER NOT NULL);
