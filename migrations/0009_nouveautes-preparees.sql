-- ==========================================================================
-- Annonces préparées (nouveautés écrites à l'avance) — RÉFÉRENCE : cette
-- instruction est lancée automatiquement par preparerTablesProfil
-- (functions/_profil.js) à la première requête ; rien à lancer à la main.
-- Base D1 « jeux-votes ». Docs : docs/cadrage-fidelisation.md, section 14.16 ;
-- annonces : functions/_nouveautes-preparees.js ; ajout : semerNouveautes
-- (functions/_nouveautes.js).
--
-- Une ligne par annonce préparée déjà ajoutée à la table nouveautes (ou sautée
-- parce qu'une annonce du même titre français couvrait déjà sa période) : elle
-- n'est jamais ajoutée une seconde fois, même si le propriétaire l'efface ou la
-- modifie dans /idees.
--   cle  clé de l'annonce (functions/_nouveautes-preparees.js)
--   le   date de l'ajout, en millisecondes
-- ==========================================================================

CREATE TABLE IF NOT EXISTS nouveautes_graines (cle TEXT PRIMARY KEY, le INTEGER NOT NULL) WITHOUT ROWID;
