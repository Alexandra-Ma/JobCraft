// Charge les variables des fichiers .env présents, comme Next : en production `.env.production`,
// en local `.env`. Une variable déjà définie (par la ligne de commande, les tests…) l'emporte.
import { existsSync } from "node:fs";

for (const file of [".env.production", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}
