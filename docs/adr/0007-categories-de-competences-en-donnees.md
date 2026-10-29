# Les Catégories de Compétences deviennent des données, et leur Nature porte les règles

Les catégories de Compétences étaient une liste fixe dans le code (frontend, backend, tooling, language, business), avec leurs libellés, leurs symboles et leurs synonymes écrits en dur dans le site, le CV JSON Resume et l'Assistant. Alexandra veut en créer et les réordonner depuis le Backoffice. Les **Catégories de Compétences** deviennent donc une collection du Corpus, comme les Compétences, et le site les lit par une nouvelle ressource de l'API (`/api/v1/skill-categories`), conformément à l'ADR 0001.

Trois règles dépendaient de l'identifiant d'une catégorie : une langue ou une compétence métier n'est jamais orpheline ; seules les langues ont un niveau CECRL ; les langues vont dans la section `languages` du CV JSON Resume. Elles sont désormais portées par la **Nature** de la Catégorie, choisie parmi trois valeurs fixes : savoir-faire, métier, langues.

## Considered Options

- **Garder la liste fixe et n'en rendre modifiables que les libellés** : peu de travail, mais aucune nouvelle Catégorie possible, ce qui est le besoin.
- **Rattacher les règles aux identifiants `language` et `business`** : pas de nouveau champ, mais une Catégorie créée par Alexandra ne pourrait jamais être traitée comme des langues ou du métier, et renommer l'identifiant casserait les règles.
- **Des drapeaux indépendants** (« jamais orpheline », « a un niveau ») : plus souple, mais permet des combinaisons sans sens ; trois Natures couvrent tous les cas réels.

## Consequences

- **Les identifiants existants sont conservés** et figés : `category` et `?category=frontend` restent compatibles pour les clients de l'API. Dans OpenAPI, `category` passe d'une énumération à un texte ; l'identifiant `categories` est réservé, car les Catégories vivent sous `/admin/competences/categories/`.
- **Une migration crée les cinq Catégories actuelles** avec leurs libellés, symboles et synonymes ; un export ou une sauvegarde sans Catégories se restaure en les recréant.
- **L'ordre des Catégories vaut partout** : site, API, CV JSON Resume, Backoffice.
- **Supprimer une Catégorie qui contient des Compétences est refusé**, comme pour une Compétence encore citée.
- **Changer de Nature ne perd rien** : le niveau d'une Compétence est conservé, et seulement masqué hors de la Nature langues.
- Le nom de groupe « Outillage et méthodes » du CV JSON Resume, écrit en dur, disparaît : c'est le libellé de la Catégorie qui sert.
