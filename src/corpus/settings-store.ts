import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { corpusStore } from "./store.ts";

/** The longest Consignes de rédaction, and the longest Lettre modèle, in characters. */
export const maxWritingInstructions = 2000;
export const maxModelLetter = 3000;

/**
 * The Réglages of the Backoffice (ticket 09), each with its default: a setting never
 * saved, or no longer valid, takes it.
 */
export const settingsSchema = z.object({
  /** From how many days without news a Candidature is to follow up. */
  relanceThreshold: z.number().int().min(1).max(60).default(7),
  /**
   * The Consignes de rédaction: Alexandra's preferences of form for every letter and
   * message (tone, formulas she does not want), in her words.
   */
  writingInstructions: z.string().max(maxWritingInstructions).default(""),
  /** The Lettres modèles: letters she wrote, examples of her voice, never of content. */
  modelLetter1: z.string().max(maxModelLetter).default(""),
  modelLetter2: z.string().max(maxModelLetter).default(""),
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
    const valid = Object.entries(settingsSchema.shape).flatMap(
      ([key, schema]) => {
        const value = schema.safeParse(saved.get(key));
        return saved.has(key) && value.success ? [[key, value.data]] : [];
      },
    );
    return settingsSchema.parse(Object.fromEntries(valid));
  }

  return {
    read,

    /** Saves the settings given, after checking them; the others stay as they are. */
    save(changes: Partial<Settings>): Settings {
      // Only the settings given: a default must not replace one saved earlier.
      const shape: Record<string, z.ZodType> = settingsSchema.shape;
      const checked = Object.entries(changes).flatMap(([key, value]) => {
        const schema = shape[key];
        return schema && value !== undefined
          ? [{ key, value: schema.parse(value) }]
          : [];
      });
      const at = new Date().toISOString();
      for (const { key, value } of checked) {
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
