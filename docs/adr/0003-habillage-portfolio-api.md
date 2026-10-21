# Un Habillage Portfolio à côté de l'Habillage API, choisi par le visiteur

L'interface façon documentation d'API est le cœur du site, mais elle intimide un lecteur non technique. Même en Rendu Humain, il voit une commande `curl`, des paramètres, des méthodes `GET` et un sélecteur JSON / YAML / Humain. On a donc ajouté un **Habillage**, une préférence qui porte sur tout le site, avec deux valeurs.
- **API** : l'interface actuelle, inchangée.
- **Portfolio** : une bannière, un menu en français sans chemins ni méthodes, et toujours le Rendu Humain. La commande `curl`, les paramètres et le sélecteur de Rendu sont cachés.

Les deux Habillages appellent la même API, avec les mêmes Routes et les mêmes vues Humain. Le Portfolio reste un client de l'API comme un autre, dans la lignée de l'ADR 0001.

À la première visite, un écran plein écran demande comment le visiteur veut découvrir le parcours. Le choix est mémorisé dans `localStorage` (`cv:habillage`). Un switch **Portfolio | API** en haut à droite permet d'en changer à tout moment.

## Considered Options

- **Étendre le Rendu (un quatrième Rendu « Portfolio »)** : le Rendu ne concerne que l'Aperçu. Or il faut aussi transformer l'en-tête, le menu et la barre de requête. Mélanger les deux notions aurait rendu « Humain » ambigu.
- **Demander « avez-vous un profil technique ? »** : la question classe le visiteur au lieu de lui proposer un format. Un recruteur tech peut préférer le Portfolio. L'écran propose donc deux formats illustrés.
- **Pas d'écran de choix, Portfolio par défaut et switch seul** : il n'y a aucune friction, mais la version API, qui est la vraie démonstration, passe inaperçue pour les développeurs.
- **Écran de choix obligatoire** : il bloque le visiteur le plus pressé, le recruteur. L'écran est donc contournable.

## Consequences

- **Habillage et Rendu sont deux préférences distinctes.** En Portfolio, le Rendu affiché est toujours Humain. En repassant en API, le visiteur retrouve le Rendu mémorisé (`cv:rendu`).
- **L'écran de choix est contournable** de trois façons :
  - « Passer » ou Échap affiche le Portfolio sans rien mémoriser, et l'écran reviendra à la prochaine visite ;
  - un lien avec `?habillage=portfolio|api` n'affiche jamais l'écran ;
  - un tel lien applique l'Habillage sans le mémoriser. Seul un choix explicite (sur l'écran ou avec le switch) est enregistré.
- **Pas de flash.** Comme pour le thème, un script exécuté avant le premier rendu pose `data-habillage` sur `<html>`. Il le fait d'après l'URL, puis d'après la préférence mémorisée. L'absence de valeur signale qu'il faut afficher l'écran de choix.
- **Changer d'Habillage conserve la Route courante.** Exception : une Route qui n'a pas de Rendu Humain (`/openapi.json`, `/resume.json`) ramène à « À propos » en Portfolio.
- **La langue devient un réglage du Portfolio.** Le Portfolio n'a plus de panneau de paramètres : un sélecteur FR / EN pilote le paramètre `lang` des Routes qui l'acceptent.
- **Deux habillages à maintenir, une seule série de vues Humain.** Le Portfolio enrichit les vues Humain par le style, sans les dupliquer.
