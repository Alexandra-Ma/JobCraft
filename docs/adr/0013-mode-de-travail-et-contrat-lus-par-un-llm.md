# Le Mode de travail et le contrat d'une offre sont lus par un LLM

Le 2026-11-05, Alexandra a testé une Recherche qui ne demandait que le télétravail, et elle a reçu des offres sur site. Sans compte, LinkedIn ignore les paramètres `f_WT` (Mode de travail) et `f_JT` (type de contrat) : il renvoie les mêmes offres avec ou sans eux. Seul `f_TPR` (date de publication) est respecté. La page de l'offre ne dit ni le Mode de travail ni le contrat dans une donnée structurée. Ils ne figurent que dans le texte. Nous avons donc décidé que **le Mode de travail et le contrat d'une offre sont lus dans son texte par un LLM**, pendant la Recherche, pour toute Plateforme qui ne les donne pas elle-même et seulement quand le Profil de recherche filtre dessus. Le LLM passe par l'interface `Fournisseur` de l'ADR 0008, avec un petit modèle (Haiku) réglable par `SEARCH_MODEL`.

## Considered Options

- **Chercher des mots-clés dans le texte** (« full remote », « 2 jours sur site »…) : gratuit et local, mais les tournures sont trop variées (« télétravail possible », « présentiel à Lyon une semaine par mois »), et une liste de motifs se maintient mal.
- **Ne pas filtrer et signaler « Mode de travail non vérifié »** : sans coût, mais les offres sur site restent dans les Annonces à traiter, et c'est ce bruit qu'Alexandra veut éviter.
- **Se connecter à LinkedIn pour que les filtres s'appliquent** : écarté par l'ADR 0010.

## Consequences

- **Le texte des offres part chez Anthropic.** Ce sont des textes publics, donc rien de privé ne sort.
- **Une offre muette est gardée, sauf pour le télétravail seul.** Quand le texte ne dit rien du Mode de travail ou du contrat, l'offre passe : il vaut mieux trier une offre de trop que d'en rater une. Exception : un Profil qui ne coche que le télétravail écarte une offre muette sur son Mode de travail, parce qu'une offre en télétravail le dit presque toujours (essai du 2026-11-05 : l'offre sur site de REXEL ne disait rien).
- **Une offre n'est lue qu'une fois.** Le Mode de travail et le contrat lus sont gardés par Plateforme et identifiant de l'offre. Les exécutions suivantes et les autres Profils de recherche les réutilisent, sans nouvel appel au LLM ni nouvelle requête à la Plateforme quand l'offre est écartée.
- **Le LLM devient nécessaire pour filtrer.** Sans clé, ou quand l'appel échoue, l'offre n'est pas importée sans filtre : elle est retentée à l'exécution suivante. Un Profil de recherche sans Mode de travail ni contrat coché n'appelle jamais le LLM.
- **Le coût se suit par exécution** (modèle et tokens). Le plafond se règle dans la console Anthropic, comme pour le générateur.
- **`f_WT` et `f_JT` restent envoyés** : sans effet aujourd'hui, ils préfiltreront si LinkedIn se remet à les respecter.
