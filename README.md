# Le Conseil de la Cité — compagnon de jeu

Site mobile qui accompagne une soirée du Conseil de la Cité (Willbac Chronicles) : règles en un clic, connexion des joueurs, vote des 3 postes. Le Gardien des Sceaux pilote depuis `gardien.html`.

- Front statique (GitHub Pages), données dans Supabase (fonctions SQL `cdc_`).
- Installation de la base : exécuter `supabase/schema.sql` dans l'éditeur SQL du projet.
- Tests : `python supabase/tests/test_local.py` (paquets `pgserver` et `psycopg`) ; interface sur serveur simulé : `tests/joueur.html` et `tests/gardien.html`.
