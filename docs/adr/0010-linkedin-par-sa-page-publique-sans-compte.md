# LinkedIn interrogé par sa page publique, sans compte connecté

La spec du suivi des candidatures (2026-10-31) n'admettait l'import automatique d'Annonces que par des sources officielles : « jamais de scraping ». Au grilling du 2026-11-02, Alexandra a choisi de commencer la Recherche automatique par **LinkedIn**, où se trouve l'essentiel des offres qui la concernent et qui n'a pas d'API d'offres ouverte aux particuliers. Le Connecteur LinkedIn lit donc les endpoints de la page publique des offres (`jobs-guest/jobs/api/seeMoreJobPostings/search` pour la liste, `jobs-guest/jobs/api/jobPosting/<id>` pour le détail), **sans jamais se connecter à un compte**, à raison d'une exécution par jour, quelques pages au plus, une pause de quelques secondes entre deux requêtes et des en-têtes de navigateur ordinaires. La règle « jamais de scraping » est remplacée par celle-ci : une Plateforme sans API s'interroge seulement par ses pages publiques, sans compte, et à un rythme humain.

## Considered Options

- **Garder la règle et commencer par France Travail** (API officielle) : sûr et stable, mais la majorité des offres pertinentes resteraient à copier à la main.
- **Lire les e-mails d'alerte LinkedIn** : conforme aux usages de LinkedIn, mais il faut ouvrir une boîte mail au script, les alertes ne donnent pas le texte de l'offre, et leurs critères ne se règlent que chez LinkedIn, pas dans les Profils de recherche.
- **Se connecter avec le compte d'Alexandra** : plus de résultats, mais c'est son profil professionnel qui risquerait une restriction.

## Consequences

- **Ce n'est pas une API** : le format peut changer sans prévenir et LinkedIn peut refuser les requêtes (429, 999). Le Connecteur s'arrête au premier refus, l'exécution le consigne et la vue Profils de recherche le signale. Seule l'IP de l'hébergement est exposée.
- **Le Connecteur est isolé** derrière l'interface commune : le couper ou le remplacer ne touche ni les Profils de recherche ni les Annonces.
- **On ne demande le détail que des offres nouvelles** : l'identifiant de la carte suffit à reconnaître une Offre vue, ce qui garde le nombre de requêtes bas.
