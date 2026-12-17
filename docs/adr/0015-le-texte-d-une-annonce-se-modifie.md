# Le texte d'une Annonce se modifie, sans garder l'ancien

Depuis l'ADR 0009, le texte d'une Annonce était gardé tel qu'il était : la page le montrait en lecture seule (« il ne se modifie pas »), parce que l'Annonce archive une offre qui disparaîtra en ligne. Les Recherches ont changé la donne : une Annonce Jooble n'a qu'un extrait d'environ 300 caractères (ADR 0014), et Alexandra doit ouvrir le lien pour lire l'offre. Le 2026-12-17, nous avons décidé que **le texte de toute Annonce se modifie**, quels que soient son origine et son statut, pour qu'Alexandra puisse y coller l'offre entière. **Le nouveau texte remplace l'ancien** : ni l'extrait d'origine ni un historique ne sont gardés.

## Considered Options

- **Garder le texte d'origine à côté du texte modifié** : l'extrait ne sert plus à rien une fois l'offre complète collée, et deux textes par Annonce compliquaient la génération du CV (lequel lire ?).
- **Un champ « texte complet » réservé aux Annonces à extrait** : il aurait fallu distinguer les origines, alors qu'une offre lue sur sa page peut aussi être tronquée ou mal lue.
- **Relire l'offre automatiquement** : impossible pour Jooble (Cloudflare, ADR 0014).

## Consequences

- **L'archive vaut ce qu'Alexandra y met** : un texte remplacé par erreur est perdu. Le garde-fou des modifications non enregistrées et la barre « Enregistrer » sont les seules protections.
- **Les mots-clés d'une Annonce sont vidés quand son texte change** : ils seront retrouvés sur le nouveau texte au prochain CV généré, comme pour une Annonce venue d'une Recherche. Aucun appel au LLM à l'enregistrement.
- **Les CV déjà générés ne changent pas** : ils ont été écrits pour l'ancien texte, et rien ne le signale.
- **Une Annonce importée d'un CSV peut recevoir un texte** : elle devient une Annonce à « texte collé », pour laquelle un CV peut être généré.
- **Aucune trace de la modification** : la page continue de dire d'où venait le texte (« Lu sur la page de l'offre », « Texte collé »), sans mention « modifié le… ».
- L'ADR 0014 reste vrai pour la Recherche : elle ne crée que des extraits. C'est Alexandra qui les complète.
