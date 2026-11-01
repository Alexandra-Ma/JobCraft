# alexandra.mv-dev.fr

Le CV et portfolio d'Alexandra Masvidal, développeuse frontend, présenté comme une **documentation d'API** : chaque section du CV est une vraie Route, appelable avec `curl`.

```sh
curl https://alexandra.mv-dev.fr/api/v1/profile
curl -H "Accept: application/yaml" https://alexandra.mv-dev.fr/api/v1/profile
curl "https://alexandra.mv-dev.fr/api/v1/skills?category=language&lang=en"
curl https://alexandra.mv-dev.fr/api/v1/skill-categories
```

Les ressources sont servies en JSON (par défaut) ou en YAML selon l'en-tête `Accept` ; tout autre format renvoie une 406. Les erreurs suivent la RFC 9457 (`application/problem+json`).

L'interface liste les Routes à gauche et affiche à droite l'Aperçu du vrai appel HTTP : commande `curl`, statut, durée, `Content-Type` et réponse.

En bas à droite, **Gally**, l'Assistant, répond aux questions en langage naturel (« Où as-tu utilisé React ? ») : elle traduit la question en appel d'une Route, fait naviguer l'Aperçu et surligne les Faits qui répondent. Tout ce qu'elle dit du parcours vient de l'API, mot pour mot ; le routage est fait par le code, sans modèle de langage (voir [ADR 0002](docs/adr/0002-assistant-code-d-abord-modele-local.md)). Sur une machine équipée de WebGPU, le visiteur peut activer le **Mode Complet** : un petit modèle (Qwen3-1.7B, 980 Mo) tourne dans son navigateur, et rien ne le quitte. Il trie les questions que le code ne sait pas router (refus poli ou papotage de chatte, signalé comme ne venant pas du CV). Son évaluation avec le vrai modèle se relance avec `pnpm eval:gally` (hors CI, voir `eval/gally/run.mjs`).

## Stack

Next.js 16 (App Router, route handlers) · TypeScript strict · SQLite (`node:sqlite`, le Corpus) · Zod (schéma du Corpus) · zod-to-openapi (spec OpenAPI 3.1 générée) · Tailwind CSS 4 · Shiki · Biome · Vitest · Playwright.

## Organisation

| Dossier | Rôle |
|---|---|
| `src/corpus` | Le Corpus : son schéma Zod et sa base SQLite (`store.ts`, migrations), voir l'[ADR 0004](docs/adr/0004-backoffice-sqlite-et-server-actions.md) |
| `src/admin` | Le Backoffice : mot de passe, session, Server Actions ; les pages sont sous `src/app/admin`, celles de la coque (barre latérale sur grand écran, barre d'onglets en bas sur mobile) dans le groupe `(shell)`, la connexion à part |
| `scripts` | `seed.ts` : charge les fixtures dans une base vide ; `admin-secrets.ts` : génère les secrets du Backoffice ; `import-images.ts` (`pnpm images:import`) : copie dans les uploads les images d'une base encore servies depuis `public/images` ; `backup.ts` et `restore.ts` : sauvegarde quotidienne et restauration (voir « Sauvegardes ») |
| `src/api` | Les ressources de chaque Route, la spec OpenAPI et la couche HTTP |
| `src/app/api/v1` | Les route handlers de l'API |
| `src/components` | L'interface (liste des Routes, Aperçu) |
| `tests` | Tests Vitest au niveau HTTP et validation du Corpus ; `tests/fixtures/corpus` : le Corpus d'origine, qui sert de seed et de données de test |
| `e2e` | Tests Playwright dans le navigateur |

Le vocabulaire du projet est défini dans [`GLOSSARY.md`](GLOSSARY.md), les décisions d'architecture dans [`docs/adr`](docs/adr).

## Développer

Prérequis : Node 24 et corepack (`corepack enable`).

```sh
pnpm install
cp .env.example .env   # puis compléter
pnpm seed              # une fois : crée ./data/cv.db depuis les fixtures, images comprises
pnpm admin:secrets     # une fois : hash du mot de passe du Backoffice et secret de session
pnpm dev               # http://localhost:3000
```

Le Corpus vit dans une base SQLite (`DATABASE_PATH`), lue au build et à chaque appel de l'API. `pnpm seed` refuse d'écraser une base qui contient déjà un Corpus : pour repartir des fixtures en local, supprimer `./data/` avant. Les tests n'utilisent jamais cette base : Vitest charge les fixtures dans une base en mémoire, Playwright dans `.e2e/cv.db`.

Variables d'environnement (voir `.env.example`) :

| Variable | Rôle |
|---|---|
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | Identifiant du site dans Umami Cloud. Sans valeur, aucune mesure d'audience n'est chargée. |
| `DATABASE_PATH` | Chemin de la base SQLite du Corpus. Obligatoire, au build comme à l'exécution. En production, un chemin absolu hors du dossier du site (`/srv/customer/data/cv/cv.db`), renseigné dans le `.env.production` du serveur. |
| `ADMIN_PASSWORD_HASH` | Hash scrypt du mot de passe du Backoffice (`/admin`), généré par `pnpm admin:secrets`. |
| `UPLOADS_DIR` | Dossier des images téléversées depuis le Backoffice, servies sous `/uploads/`. Facultatif : par défaut `uploads/` à côté de la base. |
| `BACKUPS_DIR` | Dossier des sauvegardes quotidiennes. Facultatif : par défaut `backups/` à côté de la base. |
| `CVS_DIR` | Dossier privé des fichiers des CV figés (PDF et DOCX tels qu'envoyés), jamais servi publiquement. Facultatif : par défaut `cvs/` à côté de la base. |
| `CV_PROVIDER` | Le fournisseur du générateur de CV : `claude` (l'API Claude) ou `demo`, qui rédige un CV à partir du Corpus sans LLM (développement, tests e2e). Facultatif : sans valeur, la génération n'est pas disponible et le Backoffice le dit. |
| `ANTHROPIC_API_KEY` | Avec `CV_PROVIDER=claude` : la clé de l'API Claude, créée dans la console Anthropic. Sans elle, le Backoffice dit que la génération n'est pas disponible. Le plafond de dépenses se règle dans la console Anthropic (Limits) : l'app ne compte pas. Le Corpus complet, privé compris, part chez Anthropic à chaque génération (ADR 0008). |
| `CV_MODEL` | Avec `CV_PROVIDER=claude` : le modèle. Facultatif : `claude-sonnet-5-5` par défaut. |
| `CV_DEMO_DELAY_MS` | Avec `CV_PROVIDER=demo` : le temps que le fournisseur de démonstration met à « rédiger », pour voir les étapes et pouvoir annuler. Facultatif : 0 par défaut. |
| `SESSION_SECRET` | Secret de signature des sessions du Backoffice, généré par `pnpm admin:secrets`. Le changer déconnecte partout. |

## Backoffice

Sous `/admin`, après connexion. L'enregistrement est explicite : rien n'est publié pendant la frappe.

- L'accueil (« Bonjour Alexandra », la date du jour) présente des cartes, comme la maquette A : l'état du Corpus, les sections du Corpus et, sur mobile, l'export. L'état du Corpus montre les Projets provisoires et les Compétences orphelines (citées par aucune Expérience ni aucun Projet ; les langues et les compétences métier n'en sont jamais), chacun avec un lien pour le corriger.
- Règle de tout le Backoffice : le bouton « Enregistrer » n'existe que s'il y a quelque chose à enregistrer. Dès la première modification d'un formulaire, une barre flottante, collée en bas de l'écran jusqu'au bout de la page (où elle prend sa place sans rien cacher), compte les champs modifiés, propose « Annuler les modifications » (retour aux valeurs enregistrées) et « Enregistrer » (ou ⌘S) ; elle disparaît une fois l'enregistrement réussi. Sans modification, ⌘S ne fait rien.
- Les champs bilingues s'affichent en français (par défaut), en anglais ou côte à côte (FR / EN / FR + EN en haut du formulaire) : un choix mémorisé sur l'appareil. Les champs masqués sont quand même enregistrés, et un champ en erreur s'affiche quelle que soit la vue. Les champs privés portent le badge « jamais publié ».
- Supprimer un élément demande confirmation dans une modale ; s'il est encore utilisé, une modale dit par quoi, avec un lien vers chacun. Une création ou une suppression réussie s'annonce dans un toast, sur la liste. C'est la règle de tout le Backoffice : le résultat d'un envoi (enregistrement réussi, envoi refusé) passe par un toast, jamais par un texte sous le bouton ; l'erreur propre à un champ reste à côté du champ, et le toast dit de s'y reporter.
- Les Catégories de Compétences se gèrent sous « Compétences › Catégories » : libellé, symbole affiché sur le site, Nature (Savoir-faire, Métier, Langues : elle décide des Compétences orphelines et du niveau CECRL), synonymes publics, que l'Assistant reconnaît ; leur ordre est celui du site. Une Catégorie qui contient encore des Compétences ne se supprime pas.
- Les Compétences d'une Expérience ou d'un Projet se lient en les cherchant par leur nom (ou un synonyme), au clavier ou à la souris, et se retirent d'un clic ; elles sont rangées par catégorie. Un nom inconnu propose de créer la Compétence, avec sa catégorie : elle n'est créée qu'à l'enregistrement, dans la même écriture que l'élément (ou pas du tout s'il est refusé).
- **Générateur de CV** (« CV » dans la navigation, en tête avec les Candidatures ; « Ajouter » mène à la page Nouveau CV) : à partir d'une Annonce ou d'une Cible, un CV est rédigé depuis le Corpus complet, sans rien y ajouter. L'Annonce se colle (voie principale) ou se donne par son lien : le serveur lit la page (données structurées `JobPosting` d'abord, sinon le texte principal ; liens http(s) vers un site public seulement, 10 s et 2 Mo au plus) et, s'il n'y arrive pas, demande de coller le texte. Le poste, l'entreprise, la date de publication et les mots-clés sont relevés par le fournisseur, à vérifier avant de lancer ; le texte de l'Annonce est conservé avec le CV et se relit depuis sa page. À la vérification, on note aussi le lien de l'offre et sa Plateforme (LinkedIn, Welcome to the Jungle…) : la liste part des plateformes courantes, un nom nouveau la complète, et le lien présélectionne la Plateforme d'après son domaine. Une Annonce déjà enregistrée se choisit en tête de « Une Annonce » (ou se lance depuis sa page, « Générer un CV ») : le CV renvoie à elle, sans la copier, et plusieurs CV peuvent servir la même Annonce ; une Annonce collée ici rejoint la liste des Annonces, avec les mêmes contrôles de doublon (un lien déjà enregistré fait écrire le CV pour l'Annonce existante). La Cible (poste visé, mots-clés, entreprise) sert quand il n'y a pas d'offre. Chaque puce cite les Faits dont elle vient ; un garde-fou écarte tout ce que le Corpus ne justifie pas, et le rapport montre les mots-clés couverts et les Écarts. Les règles suivies sont dans `docs/regles-ats.md` (validées, sources citées). La génération tourne en arrière-plan : la page du CV suit ses étapes en direct (et propose de l'annuler), on peut la quitter, et un toast prévient de la fin depuis n'importe quelle page, avec une pastille sur « CV ». Une génération coupée par un redémarrage du site passe en échec, à relancer. Une fois rédigé, le brouillon se relit sur sa page : les champs à gauche (nom privé, intitulé visé, Profil, intitulés de poste, puces, ordre des sections et des éléments), l'aperçu du CV à droite, mis à jour pendant la frappe. Une puce sélectionnée montre ses Faits, avec un lien vers l'élément du Corpus ; une puce ajoutée porte « ajoutée à la main ». Employeurs, lieux, dates et écoles restent ceux du Corpus. L'enregistrement est explicite, avec la barre des modifications et ⌘S comme pour le Corpus. Le rapport détaille, pour chaque mot-clé couvert, les Faits qui le justifient, et met les Écarts en tête. Le CV se télécharge en PDF et en DOCX, nommés « Prénom_Nom_CV », rendus par du code (jamais par le LLM) depuis la version enregistrée, selon un template ATS unique (`src/generator/cv-layout.ts`), habillé comme le CV imprimé du Portfolio : un bandeau bleu pâle au texte foncé pour le nom et les coordonnées, intitulés en bleu ; une colonne, Helvetica pour le PDF et Arial pour le DOCX, intitulés standards, dates en toutes lettres, une coordonnée par ligne, aucune césure (un mot coupé échappe à un ATS). La photo du Profil, désactivée par défaut, s'ajoute CV par CV (case dans la relecture), ronde, à gauche du nom dans le bandeau, réduite pour garder le fichier léger. À côté de la relecture, l'aperçu en direct ou le PDF enregistré. Au moment de l'envoyer, on **fige** le CV (après confirmation ; ce sont les modifications enregistrées qui comptent) : son PDF et son DOCX sont rendus une dernière fois et gardés tels quels dans `CVS_DIR`, servis ensuite par le même lien, réservé au Backoffice, si bien qu'un changement de template ne touche pas un CV déjà envoyé. Un CV figé ne se modifie plus, sauf son nom privé ; il se **duplique** en un brouillon « Copie de … », lié à l'original, sans son Annonce ni sa Cible (donc sans rapport). Supprimer un CV figé retire aussi ses fichiers ; supprimer un CV, quel qu'il soit, garde son Annonce. Un CV fait en dehors de l'app se **dépose** en PDF (« Un fichier » sur la page Nouveau CV ; 5 Mo au plus, type vérifié sur le contenu du fichier, nom obligatoire) : c'est un CV importé, figé par nature, sans contenu ni rapport, gardé tel quel dans `CVS_DIR` et affiché sur sa page. La page « CV » (`/admin/cv`, 2026-11-01) est une table pleine largeur qui réunit CV générés et importés : CV (nom), Origine (généré, importé, copie de…), Annonce ou Cible (en lien vers l'Annonce), Statut (brouillon, figé, génération en cours, échec, annulée), Créé le, Candidatures ; recherche (`?q=`) et pastilles de statut au-dessus, tri par en-tête (`?sort=<col>&order=asc|desc`, le plus récent d'abord par défaut), un bloc par CV sur téléphone. La page d'un CV s'ouvre en pleine largeur, avec un lien « ← CV » ; la relecture et un CV figé gardent leurs deux colonnes. L'accueil du Backoffice montre les trois derniers CV, avec leur statut et leurs fichiers. Le CV garde le modèle et les tokens consommés ; les règles et le Corpus sont mis en cache chez Anthropic quelques minutes, ce qui réduit le coût des générations rapprochées.
- **Annonces** (groupe « Candidatures » de la navigation, onglet « Candidatures » sur mobile ; ADR 0009) : l'Annonce est le point de départ d'une réponse. « Ajouter » colle le texte d'une offre repérée ou donne son lien, comme pour un CV, puis « Enregistrer l'Annonce » la garde **à traiter**, sans rien générer. La liste va de la dernière ajoutée à la plus ancienne ; par défaut elle montre les Annonces en cours (à traiter, retenues, écartées), les autres (non retenues, expirées) à la demande, par leur filtre. Sur sa page, le poste, l'entreprise, le lien, la Plateforme et la date se corrigent ; le texte, jamais. Une même offre vue sur plusieurs Plateformes donne une Annonce par Plateforme : un lien déjà enregistré ouvre son Annonce au lieu d'en créer une ; le même poste dans la même entreprise sur la même Plateforme est signalé avant d'« Enregistrer quand même » ; sur une autre Plateforme, la page de l'Annonce rappelle l'offre semblable, pour répondre partout. Sa page liste les CV générés pour elle et propose « Générer un CV » (pas pour une Annonce non retenue ou expirée) ; la page d'un CV renvoie à son Annonce. Sur sa page, une Annonce se trie : « Écarter » la met de côté, « Reprendre » la remet à traiter ; « Non retenue » (elle ne correspond pas à la recherche) et « Expirée » (l'offre est fermée) sont définitifs, après confirmation, et la sortent de la liste par défaut. « Retenue » ne se choisit pas : elle viendra avec sa Candidature. « Supprimer » (après confirmation) corrige une Annonce saisie par erreur, tant qu'aucun CV n'y renvoie. L'accueil compte les Annonces à traiter, avec un lien vers la liste filtrée (`?badge=à traiter` choisit le filtre à l'arrivée).
- **Candidatures** (groupe « Candidatures » de la navigation : Liste, Kanban et Annonces ; l'onglet « Candidatures » sur mobile et la palette ⌘K mènent au Kanban) : depuis la page d'une Annonce, « Créer la Candidature » choisit le CV transmis (ceux de l'Annonce d'abord, puis les CV figés ou importés, ou aucun) et le statut : **à envoyer** (un brouillon est permis, il reste modifiable) ou **envoyée**, à une date d'envoi (aujourd'hui par défaut). Envoyée avec un brouillon, le CV est d'abord figé (« Figer le CV et marquer envoyée ») : le lien montre toujours ce qui a été envoyé. L'Annonce passe alors à « retenue », avec un lien vers sa Candidature ; une Annonce n'a qu'une Candidature. La page d'une Candidature donne son statut et sa date, la date de l'offre et la date d'envoi, le CV transmis (et son PDF tel qu'envoyé), l'Annonce et son texte, et son Journal (créée, CV joint, statut). Un CV qu'une Candidature utilise ne se supprime plus, ni son Annonce : le refus donne le lien vers la Candidature. La liste des CV compte les Candidatures de chacun. « Ajouter » de la Liste ouvre « Nouvelle Candidature », par type : **Annonce** (les Annonces à traiter ou écartées sans Candidature, en cartes vers leur page, où la Candidature se crée ; ou « Ajouter une Annonce »), **Spontanée** (envoyée à une entreprise sans offre) ou **Transmission** (un CV transmis sur demande : France Travail, un cabinet, le réseau ; hors statistiques). Ces deux-là demandent un destinataire, un poste facultatif, un CV facultatif et le même statut de départ, avec la même règle pour un brouillon. La page d'un CV liste ses Candidatures et propose « Créer une Candidature avec ce CV » (figé ou importé) ou « Figer et créer la Candidature » (brouillon rédigé, après confirmation) : un CV né d'une Annonce mène à la page de l'Annonce, le CV choisi (ou à sa Candidature si elle en a déjà une) ; un CV né d'une Cible, à une Candidature spontanée avec l'entreprise et le poste de la Cible ; une copie ou un CV importé, au choix du type. La page d'une Candidature affiche son type en badge. **Suivre** : sur sa page, le statut change à une date déclarée (aujourd'hui par défaut, « j'ai relancé hier ») ; dans la Liste, le menu de statut de chaque carte le change tout de suite, daté du jour. Un toast « Statut changé » propose « Annuler » pendant 10 secondes : c'est la seule suppression permise dans le Journal (ADR 0006), refusée au-delà. Passer au-delà de « à envoyer » demande un CV figé, importé ou aucun : avec un brouillon, la page propose « Figer le CV et changer le statut ». Le passage à « envoyée » date l'envoi ; revenir à « à envoyer » l'efface. « Relancer » (Candidature envoyée ou relancée) inscrit une relance datée à chaque fois et passe le statut à « relancée » ; choisir « relancée » dans un menu est aussi une relance. La page montre le nombre et les dates des relances, et le Journal tout ce qui s'est passé (statuts, relances, CV joint, changé ou retiré). Le CV transmis se change (même règle), les notes libres s'enregistrent avec la barre d'enregistrement, et « Supprimer cette Candidature » (après confirmation, définitif) retire aussi son Journal : son CV reste, son Annonce redevient à traiter. La Liste met les Candidatures à envoyer d'abord (par date de l'offre), puis les envoyées de la plus récente à la plus ancienne ; chaque carte dit la date d'envoi, la date de l'offre, le CV et les relances, et ses badges (statut, type) servent de filtres, gardés dans l'adresse (`?badge=`). **Importer** (lien « Importer un fichier CSV » de « Nouvelle Candidature ») : les candidatures d'avant le Backoffice, depuis le modèle à télécharger (Type, Destinataire, Poste, Lien, Plateforme, Date de l'offre, Date d'envoi, Statut, Date du statut, Notes ; séparateur « ; » ou « , », dates AAAA-MM-JJ ou JJ/MM/AAAA, 512 Ko au plus). L'aperçu montre les Candidatures à créer, les erreurs ligne par ligne et les doublons (même destinataire, même poste, même date d'envoi), ignorés ; rien n'est écrit tant qu'une ligne est en erreur, puis tout l'est d'un coup. Une réponse à une Annonce crée son Annonce « retenue », sans texte (« Texte non archivé »), ou reprend celle qu'un lien déjà enregistré désigne ; son Journal commence par « importée », puis les statuts datés d'après le fichier, pour que les statistiques passées restent justes. Les CV se joignent ensuite. Une Annonce importée n'a pas de texte : elle ne sert pas à générer un CV.
- **Kanban des Candidatures** (`/admin/candidatures/kanban`, leur vue par défaut) : une colonne par statut (À envoyer, Envoyée, Relancée, Entretien, Offre) et « Clôturées » pour les refusées et les abandonnées, chacune avec son nombre. Sur grand écran, une carte se glisse d'une colonne à l'autre (glisser-déposer natif) ; glissée sur « Relancée », c'est une relance de plus. Chaque carte a aussi son menu de statut et, une fois envoyée, « Relancer » (clavier, téléphone). Mêmes règles que la Liste : un CV brouillon refuse d'aller au-delà de « à envoyer » (le refus le dit), et « Annuler » reste proposé 10 secondes. Sur téléphone, une colonne à la fois, choisie dans « Colonne ». Le filtre par type (`?badge=`) est le même que celui de la Liste, et « Voir la Liste » le garde. Une carte ouvre la page de sa Candidature.
- **Table des Candidatures** (`/admin/candidatures`, 2026-11-01) : une vraie table pleine largeur, sous le bandeau de statistiques et les filtres (recherche validée par Entrée ou « Filtrer », pastilles statut / type / à relancer) : Statut (menu qui le change dans la ligne), Candidature, Type, Créée le, Envoyée le, Dernière action (la dernière ligne du Journal et sa date), Sans nouvelle, CV. Un clic sur un en-tête trie la table (`?sort=<col>&order=asc|desc`) ; par défaut, la dernière action la plus récente d'abord. Sur téléphone, chaque ligne devient un bloc. La page d'une Candidature s'ouvre en pleine largeur, avec un lien « ← Candidatures ». Les paramètres d'adresse sont en anglais : `period`, `sort`, `order`, `q`, `badge`.
- **Statistiques des Candidatures** : un bandeau en tête de la Liste et du Kanban compte, sur la période choisie (cette semaine, à partir du lundi, ce mois-ci, ce trimestre ou tout ; gardée dans l'adresse, `?period=week|month|quarter|all`, d'une vue à l'autre), les Candidatures envoyées, les relances (une à une), les entretiens, les refus et les offres, d'après les dates déclarées du Journal, et le taux d'entretien : parmi les Candidatures envoyées sur la période, la part qui a obtenu un entretien (ou une offre), même plus tard. Les Transmissions n'y entrent pas ; plusieurs Annonces de la même offre comptent chacune. L'accueil reprend les chiffres de la semaine (carte « Cette semaine »).
- **À relancer et Réglages** : une Candidature envoyée, relancée ou en entretien dit depuis combien de jours elle est **sans nouvelle** (depuis la date déclarée de son dernier changement de statut ou de sa dernière relance, en jours de calendrier à Paris), sur sa carte de la Liste et sur sa page. Une réponse à une Annonce ou une Candidature spontanée, envoyée ou relancée, sans nouvelle depuis le seuil de relance ou plus, est **à relancer** : badge mis en évidence et filtre de la Liste (`?badge=à relancer`), encart sur sa page, et carte « À relancer » sur l'accueil (les plus anciennes d'abord). Une Transmission ne l'est jamais. Le seuil se règle dans **Réglages** (en bas de la barre latérale, sur l'accueil sur mobile, ou par ⌘K) : 7 jours par défaut, de 1 à 60. Rien n'est envoyé : ni notification, ni e-mail.
- **⌘K** (Mac) ou **Ctrl+K**, le bouton « Rechercher » de la barre latérale ou l'onglet « Rechercher » sur mobile ouvrent la palette : aller à une section, ouvrir un élément du Corpus par son nom (privés compris), créer un élément. Flèches, Entrée, Échap ; chaque mot tapé doit figurer dans le nom ou la description de l'élément.
- **⌘S** (Mac) ou **Ctrl+S** enregistre le formulaire ouvert. Profil et Contact forment un seul formulaire : un enregistrement écrit les deux, ou aucun si l'un est invalide.
- Quitter une page avec des modifications non enregistrées (lien, bouton retour, fermeture de l'onglet) demande confirmation. Il n'y a pas de brouillon : une saisie abandonnée est perdue.

## Sauvegardes

Deux filets, en plus du dépôt :

- **Export JSON**, à la demande : le bouton « Exporter le Corpus (JSON) » de la page d'accueil du Backoffice (ou « Exporter (JSON) » dans sa barre latérale) télécharge `corpus-AAAA-MM-JJ.json` : le Corpus complet, privé compris, et, sous la clé `generator`, ce que contiennent le générateur de CV et le suivi (Plateformes, Annonces et leur statut, Cibles, CV avec leur contenu, leur rapport et leur statut, Candidatures, Journal, Réglages). Les fichiers n'y sont pas, seulement leurs noms : ni les images, ni les PDF et DOCX des CV.
- **Sauvegarde quotidienne** : `pnpm backup` copie la base (copie cohérente, même pendant une écriture), les images et les fichiers des CV (le dossier `cvs/`) dans `backups/AAAA-MM-JJ/` à côté de la base (`/srv/customer/data/cv/backups/` en production). Il garde les 7 derniers jours ; relancé le même jour, il remplace la sauvegarde du jour.

### Tâche planifiée chez Infomaniak

Dans le Manager, le planificateur de tâches de l'hébergement : une tâche quotidienne (la nuit, par exemple à 3 h) qui exécute, avec le dossier du site à la place de `<site>` :

```sh
cd /srv/customer/sites/<site> && npx pnpm@12.14.0 backup
```

Si la tâche ne trouve pas `npx`, remplacer `npx` par le chemin donné par `which npx` en SSH. Pour vérifier, lancer la même commande une fois par SSH, puis le lendemain : `ls /srv/customer/data/cv/backups/` doit montrer un dossier par jour.

### Restaurer

Par SSH, dans le dossier du site, avec une sauvegarde **ou** un export JSON :

```sh
npx pnpm@12.14.0 restore /srv/customer/data/cv/backups/2026-10-27
npx pnpm@12.14.0 restore ~/corpus-2026-10-27.json
```

La source est d'abord validée à part : si elle est invalide, rien ne change. La base actuelle est gardée dans `/srv/customer/data/cv/avant-restauration.db` : restaurer ce fichier (`npx pnpm@12.14.0 restore /srv/customer/data/cv/avant-restauration.db`) annule la restauration. Les images manquantes sont recopiées depuis la sauvegarde, et les fichiers des CV de la sauvegarde remplacent ceux du dossier `cvs/`. Un export JSON ne contient pas de fichiers : les images et les fichiers des CV qu'il cite doivent encore être sur le serveur. Un export d'avant le générateur de CV se restaure sans CV, un export d'avant le suivi sans Candidature, un export d'avant les Réglages avec leurs valeurs par défaut. Une sauvegarde ou un export d'avant les Catégories de Compétences se restaure aussi : il retrouve les cinq Catégories d'origine (Frontend, Backend, Outillage, Langues, Métier). Ensuite, cliquer « reconstruire » dans le Manager : le site garde le Corpus en cache jusque-là.

Pour déposer un export JSON sur le serveur sans SFTP : `cat > ~/corpus.json` en SSH, coller le contenu, puis Ctrl+D.

## Lien partageable

L'état de l'explorateur est dans l'URL : `?route=/experiences&domain=tech&rendu=humain`. `route` est le chemin appelé sous `/api/v1`, suivi de ses paramètres de requête et du Rendu (`json`, `yaml`, `humain`).

## Vérifier

```sh
pnpm lint              # Biome
pnpm typecheck         # TypeScript
pnpm test              # Vitest : API et Corpus
pnpm test:e2e:install  # une fois : navigateur Playwright
pnpm test:e2e          # Playwright : build de production puis tests navigateur
```

La CI GitLab exécute ces mêmes commandes à chaque push.

## Crédits

Ce site s'inspire du CV en ligne de [Pierre Burel](https://pierreburel.com/). Le site a été construit en collaboration avec [Claude Code](https://claude.com/claude-code).
