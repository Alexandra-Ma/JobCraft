# Une vraie API, appelée par l'interface elle-même

L'interface façon Swagger aurait pu importer le Corpus directement et simuler les réponses : visuellement, rien ne l'aurait distinguée d'une vraie API. On a choisi au contraire une vraie API (route handlers Next.js sous `/api/v1/`), que l'interface appelle par HTTP comme n'importe quel client, avec une négociation de contenu (`Accept: application/json` / `application/yaml`). Le site est une démonstration de savoir-faire : chaque Route doit fonctionner avec `curl`, et l'Aperçu affiche la requête réelle (commande `curl`, statut, temps de réponse, `Content-Type`).

## Considered Options

- **Fausse API (données importées, YAML converti côté client)** : plus simple et entièrement statique, mais l'affirmation « routes réellement appelables » deviendrait fausse, et c'est précisément ce qu'un lecteur technique vérifiera.
- **Fichiers JSON statiques générés au build** : appelables, mais incompatibles avec la négociation de contenu et les paramètres de filtre.

## Consequences

- Il faut un serveur Node.js (hébergé chez Infomaniak) au lieu d'un hébergement statique pur.
- Le rendu Humain consomme le JSON de l'API ; il n'a pas d'accès privilégié au Corpus.
