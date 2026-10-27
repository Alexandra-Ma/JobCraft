# alexandra.mv-dev.fr

Le CV et portfolio d'Alexandra Masvidal, développeuse frontend, présenté comme une **documentation d'API** : chaque section du CV est une vraie Route, appelable avec `curl`.

```sh
curl https://alexandra.mv-dev.fr/api/v1/profile
curl -H "Accept: application/yaml" https://alexandra.mv-dev.fr/api/v1/profile
curl "https://alexandra.mv-dev.fr/api/v1/skills?category=language&lang=en"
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
| `src/admin` | Le Backoffice : mot de passe, session, Server Actions ; les pages sont sous `src/app/admin` |
| `scripts` | `seed.ts` : charge les fixtures dans une base vide ; `admin-secrets.ts` : génère les secrets du Backoffice ; `import-images.ts` (`pnpm images:import`) : copie dans les uploads les images d'une base encore servies depuis `public/images` |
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
| `SESSION_SECRET` | Secret de signature des sessions du Backoffice, généré par `pnpm admin:secrets`. Le changer déconnecte partout. |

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
