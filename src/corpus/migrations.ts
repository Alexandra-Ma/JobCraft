/**
 * Les migrations du schéma de la base, dans l'ordre : la migration n°1 est la première
 * de la liste. `PRAGMA user_version` retient le numéro de la dernière appliquée.
 * Une migration publiée ne se modifie plus : on en ajoute une nouvelle à la fin.
 */
export const migrations: string[] = [
  // 1. Une table par entité. Le Profil et le Contact n'ont qu'une ligne ; les autres
  // entités sont ordonnées par `position` et portent une Visibilité.
  `
  CREATE TABLE profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE contact (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  ${["skills", "experiences", "education", "projects"]
    .map(
      (table) => `
  CREATE TABLE ${table} (
    id TEXT PRIMARY KEY,
    position INTEGER NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'prive')),
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
    )
    .join("\n")}
  `,
];
