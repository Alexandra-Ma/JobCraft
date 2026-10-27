# Un Backoffice qui écrit le Corpus dans SQLite par des Server Actions

Le Corpus vivait dans des fichiers TypeScript validés par Zod au build : pour ajouter une Expérience ou un Projet, il fallait modifier le code et redéployer. Il passe dans une base **SQLite**, ouverte avec `node:sqlite` (intégré à Node 24), et se modifie depuis un **Backoffice** sous `/admin`, dans la même app Next et protégé par un mot de passe unique. Le Backoffice écrit par des **Server Actions**. L'API publique reste en lecture seule et ne montre que le Corpus public.

Chaque entité a sa table (`profile`, `contact`, `skills`, `experiences`, `education`, `projects`) avec quelques colonnes communes (`id`, `position`, `visibility`, `updated_at`) et le contenu de l'élément en JSON dans `data`. **Le schéma Zod reste la source de vérité** : il valide chaque écriture et chaque lecture, et la spec OpenAPI en est toujours générée.

## Considered Options

- **Garder les fichiers TypeScript** : aucune infrastructure, mais chaque modification passe par le code, et les champs privés destinés au futur générateur de CV n'ont nulle part où vivre sans être publiés dans le dépôt.
- **`better-sqlite3`** : la bibliothèque habituelle, mais c'est un module natif à compiler, et c'est fragile sur un hébergement mutualisé sans outils de build. `node:sqlite` n'a rien à installer.
- **MySQL / MariaDB d'Infomaniak** : solide, mais c'est un service de plus pour une seule utilisatrice, sans moyen simple d'avoir une base en mémoire pour les tests.
- **Un modèle relationnel complet** (une colonne par champ, tables de liaison) : il dédoublerait le schéma Zod et alourdirait chaque évolution du Corpus. Les références croisées sont vérifiées par le code à l'écriture, comme le faisait le test du Corpus.
- **Un seul document JSON pour tout le Corpus** : simple, mais chaque écriture réécrit tout et la Visibilité par élément devient pénible à filtrer.
- **Une API d'administration REST** : utile pour d'autres clients, mais inutile tant que le Backoffice est le seul. On la garde pour une éventuelle app autonome.

## Consequences

- **L'ADR 0001 reste valable pour l'interface publique.** Le Rendu Humain, le Portfolio et Gally passent toujours par l'API et n'ont aucun accès privilégié à la base. Le Backoffice est un autre client, qui n'écrit que par des Server Actions.
- **Chaque Server Action vérifie elle-même la session**, puisqu'elle est appelable directement : protéger les pages `/admin` ne suffit pas.
- **Une Visibilité par élément, et deux schémas dérivés.** Le schéma complet sert au Backoffice. Le schéma public retire les éléments et champs privés, et c'est de lui qu'est générée la spec OpenAPI. Un test vérifie qu'aucun élément privé ne fuit par une Route publique.
- **La base vit hors du dossier du site** (`~/data/cv/cv.db` chez Infomaniak, chemin donné par `DATABASE_PATH`), parce que « reconstruire » remplace le dossier du site. Il faut donc des migrations appliquées au démarrage, un seed unique depuis les anciens fichiers et une sauvegarde quotidienne.
- **Les anciens fichiers du Corpus deviennent des fixtures de test.** Les tests tournent sur une base en mémoire chargée depuis ces fixtures, jamais sur la vraie base.
- **`node:sqlite` est encore marqué expérimental dans Node 24** : son API peut changer d'une version à l'autre. Tout l'accès SQLite passe donc par un seul module, `corpus-store`, et la version de Node est fixée.
- **Une modification est publiée dès l'enregistrement** : pas de brouillon global ni d'historique. L'export JSON et les sauvegardes en tiennent lieu.
