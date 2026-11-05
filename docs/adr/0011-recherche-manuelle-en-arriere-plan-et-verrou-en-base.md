# Une Recherche manuelle tourne dans le processus du site, et la Recherche en cours sert de verrou

Avant de câbler la tâche planifiée, Alexandra veut lancer une Recherche depuis le Backoffice, pour essayer le script puis pour rattraper un matin où la tâche a échoué. Une Recherche dure plusieurs minutes, à cause de la pause de 2 à 5 s entre deux requêtes à une Plateforme (ADR 0010). Le bouton la démarre donc **après la réponse**, dans le processus Next du site (`after()`), comme la génération d'un CV (ADR 0005), avec le même `runSearches` que le script. Chaque Recherche, manuelle ou job, est une ligne de `search_launches`. Une ligne sans fin, commencée il y a moins de 30 min, est le **verrou** : le bouton est alors désactivé, et le script s'arrête avec un message, sans erreur. Deux Recherches en même temps doubleraient les requêtes et le risque d'un refus de LinkedIn.

## Considered Options

- **Attendre la fin dans la requête** (Server Action bloquante) : plusieurs minutes d'écran figé, et une coupure probable par le proxy d'Infomaniak.
- **Lancer `pnpm job-search` comme processus enfant** : c'est le script exact, mais il faut lire sa sortie et surveiller un processus de plus, alors que `runSearches` s'appelle directement.
- **Un verrou à part** (fichier ou table dédiée) : le Journal des recherches a déjà besoin d'une ligne par Recherche ; la même ligne suffit, et elle se voit dans le Backoffice.

## Consequences

- **Le verrou vaut entre processus** : le site et la tâche planifiée ouvrent la même base SQLite, et le verrou se prend dans une transaction.
- **Un redémarrage du site perd la Recherche manuelle en cours.** Sa ligne reste sans fin ; passé 30 min, elle s'affiche « interrompue » et le verrou est libéré. Les Annonces déjà créées restent, et les Offres vues évitent les doublons à la Recherche suivante.
- **Les noms du code ne suivent pas le glossaire** : `search` / `searches` désignent les Profils de recherche (le nom d'avant le renommage), `search_launches` / `SearchLaunch` les Recherches. Renommer les tables existantes coûterait une migration sans rien changer pour Alexandra.
