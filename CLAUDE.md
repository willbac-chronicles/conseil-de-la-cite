# Le Conseil de la Cité — compagnon de jeu de Willbac Chronicles

Appli web qui accompagne la soirée du Conseil de la Cité (jeu de rôle social, 12 à 40 joueurs) : référence des règles, connexion des joueurs, vote des 3 postes, registre des biens tenu par le Gardien des Sceaux (MJ).
Soirée : mar. 5 janv. 2027 chez EVA Poitiers (Wi-Fi sur place). Réponses en français, concises.

## Références
- Règles : doc des règles v4 (https://claude.ai/artifact/1MCYX7FQhmat5eyc3D98pb), tenu dans le fil du Conseil de la Cité. `assets/regles.js` en est la version joueur : à remettre à jour à chaque nouvelle version du doc.
- Périmètre validé le 16 déc. 2026 : doc « Compagnon de jeu du Conseil de la Cité – état des lieux et périmètre » (https://claude.ai/artifact/XCFFVTTkJEQF3N5EkAQr3p).
- Dépôt : willbac-chronicles/conseil-de-la-cite (public), en ligne sur https://willbac-chronicles.github.io/conseil-de-la-cite/ (GitHub Pages, branche main) depuis le 16 déc. 2026. Les documents internes (fiches, objectifs, résolutions) restent hors Git (dossier `docs/` exclu).

## Décisions (Mathieu, 16 déc. 2026)
- Un seul QR code, identique sur toutes les fiches, qui ouvre le site. Rien d'autre d'imprimé par fiche.
- Connexion ouverte au signal du Gardien : le joueur choisit son personnage et crée un code à 4 chiffres. Un problème = le joueur vient voir le Gardien avec sa fiche, qui réinitialise.
- Vote : un écran en 3 sections, chrono de 2 min, envoi unique et définitif, pas de résultat côté joueur. Le Gardien voit qui a voté pour qui.
- Vote délégué : le payeur a une section de plus pour le poste du contrat, avec les voix du rallié ; le rallié vote pour les 2 autres postes.
- Charme et désargentés gérés par le Gardien. Égalités à main levée, hors appli. Plan B : le Gardien saisit le vote d'un joueur.
- Registre des biens uniquement par le Gardien ; voix = 1 + influence des biens. Les pièces restent physiques (pas de suivi de l'argent).
- Ajouts du 22 déc. 2026 : écran d'attente joueur jusqu'à « Partie lancée » (onglet Joueurs, colonne `started`) ; nom de personnage facultatif saisi à la création du code, affiché « Nom · Rôle », corrigeable par le Gardien (`persona`) ; style médiéval victorien à cadres arrondis.
- Ajouts du 25 déc. 2026 : arrivée par QR sur l'écran d'identification ; boutons Gardien (onglet Joueurs) Autoriser la connexion, Lancer la partie, Terminer la partie (`ended`), Remise à zéro (`cdc_org_reset_game` : biens rendus à `initial_owner_id`, tout le reste effacé, journal compris). Règles toujours consultables.
- Le Gardien pilote depuis un ordinateur. Préparation importée d'un Google Sheet, comme pour Wanted.

## Dossier
- `index.html` : site joueur (onglets Règles et Voter). `assets/regles.js` (texte des règles), `regles-ui.js`, `vote.js`.
- `gardien.html` + `assets/gardien.js` : écran du Gardien (Joueurs, Biens, Candidats, Vote, Préparation, Journal).
- `assets/common.js` (client Supabase, horloge serveur), `styles.css`, `icon.svg`, `qr-conseil.png|svg` (QR du site).
- `sw.js` : lecture des règles hors connexion. Monter le numéro `CACHE` et les `?v=` à chaque mise en ligne.
- `supabase/schema.sql` (ré-exécutable), `supabase/tests/test_local.py` (Postgres jetable, paquet pgserver).
- `tests/joueur.html`, `tests/gardien.html` + `tests/mock-rpc.js` : interface sur serveur simulé, sans Supabase (code Gardien de test : TEST).
- Serveur local : configuration « conseil-local » de `../.claude/launch.json` (port 8791).

## Supabase
- Projet dédié « conseil-de-la-cite » (lfvtsvkhnhcrmnppyltf, Francfort, offre gratuite, organisation Wllbac Chronicles), créé le 16 déc. 2026. Indépendant de Wanted.
- schema.sql exécuté le 16 déc. 2026 ; connexion anonyme activée ; limite des connexions anonymes relevée à 300/h par IP (40 téléphones derrière le même Wi-Fi).
- Toute la logique passe par des fonctions SQL `security definer` ; aucune lecture ou écriture directe des tables (vérifié sur la vraie base).
- Code du Gardien : `select org_code from cdc_game;` dans l'éditeur SQL.
- Le projet se met en pause après 7 jours sans activité : le réveiller avant chaque test et le matin du 5 janv.

## Règles de travail
1. Proposer avant d'appliquer : aucun commit ni push sans accord.
2. Aucune action sur la base de production (exécuter schema.sql, réinitialiser, importer) sans accord explicite.
3. Ne jamais divulguer une résolution ou une information réservée au Gardien dans le site joueur ni dans le dépôt.
4. Distinguer ce qui est confirmé, supposé ou proposé ; ne rien présenter comme testé sans l'avoir testé.
