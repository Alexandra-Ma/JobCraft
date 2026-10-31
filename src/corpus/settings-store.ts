import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { corpusStore } from "./store.ts";

/**
 * The Réglages of the Backoffice (ticket 09), each with its default: a setting never
 * saved, or no longer valid, takes it.
 */
export const settingsSchema = z.object({
  /** From how many days without news a Candidature is to follow up. */
  relanceThreshold: z.number().int().min(1).max(60).default(7),
});

export type Settings = z.infer<typeof settingsSchema>;

const rowsSchema = z.array(z.object({ key: z.string(), value: z.string() }));

/** The Réglages, in the database of the Corpus. */
export function openSettingsStore(db: DatabaseSync) {
  function read(): Settings {
    const saved = new Map(
      rowsSchema
        .parse(db.prepare("SELECT key, value FROM reglages").all())
        .map((row): [string, unknown] => [row.key, JSON.parse(row.value)]),
    );
    // A value no longer valid gives way to its default, setting by setting.
    const threshold = settingsSchema.shape.relanceThreshold.safeParse(
      saved.get("relanceThreshold"),
    );
    return settingsSchema.parse(
      threshold.success ? { relanceThreshold: threshold.data } : {},
    );
  }

  return {
    read,

    /** Saves the settings given, after checking them; the others stay as they are. */
    save(changes: Partial<Settings>): Settings {
      const checked = settingsSchema.partial().parse(changes);
      const at = new Date().toISOString();
      for (const [key, value] of Object.entries(checked)) {
        if (value === undefined) continue;
        db.prepare(
          "INSERT INTO reglages (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
        ).run(key, JSON.stringify(value), at);
      }
      return read();
    },
  };
}

export type SettingsStore = ReturnType<typeof openSettingsStore>;

/** The Réglages of the site's database (the same connection as the Corpus). */
export function settingsStore(): SettingsStore {
  return openSettingsStore(corpusStore().connection());
}
