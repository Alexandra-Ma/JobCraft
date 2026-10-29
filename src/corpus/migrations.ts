/**
 * Les migrations du schéma de la base, dans l'ordre : la migration n°1 est la première
 * de la liste. `PRAGMA user_version` retient le numéro de la dernière appliquée.
 * Une migration publiée ne se modifie plus : on en ajoute une nouvelle à la fin.
 * Exception : la n°2 a été rendue rejouable (2026-10-29), sans changer son effet, pour
 * survivre à une ancienne version du code qui aurait remis `user_version` à 1.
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
  // 2. Skill categories become data (ADR 0007). No Visibility: a category shows on the
  // site as soon as it has a public Skill. An existing Corpus gets today's five; a new
  // database gets its own when seeded. Written out in full: a published migration never
  // changes, even if the defaults of the code do.
  `
  CREATE TABLE IF NOT EXISTS skill_categories (
    id TEXT PRIMARY KEY,
    position INTEGER NOT NULL,
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  INSERT INTO skill_categories (id, position, data, updated_at)
  SELECT id, position, data, datetime('now') FROM (
    SELECT 'frontend' AS id, 0 AS position, '{"id":"frontend","label":{"fr":"Frontend","en":"Frontend"},"symbol":"</>","nature":"skills","aliases":["front","front end"]}' AS data
    UNION ALL SELECT 'backend', 1, '{"id":"backend","label":{"fr":"Backend","en":"Backend"},"symbol":"{ }","nature":"skills","aliases":["back","back end"]}'
    UNION ALL SELECT 'tooling', 2, '{"id":"tooling","label":{"fr":"Outillage","en":"Tooling"},"symbol":">_","nature":"skills","aliases":["outils","tools"]}'
    UNION ALL SELECT 'language', 3, '{"id":"language","label":{"fr":"Langues","en":"Languages"},"symbol":"Aa","nature":"languages"}'
    UNION ALL SELECT 'business', 4, '{"id":"business","label":{"fr":"Métier","en":"Business"},"symbol":"§","nature":"business","aliases":["métiers"]}'
  )
  WHERE EXISTS (SELECT 1 FROM profile)
    AND NOT EXISTS (SELECT 1 FROM skill_categories);
  `,
];
