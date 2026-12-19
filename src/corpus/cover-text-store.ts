import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { recoverInterruptedCoverTexts } from "@/generator/cover-background";
import { parisToday } from "./candidature-store.ts";
import { type CoverTextKind, coverTextKinds } from "./cover-text-kinds.ts";
import { corpusStore } from "./store.ts";

export { type CoverTextKind, coverTextKinds };

export const coverTextGenerations = [
  "running",
  "done",
  "failed",
  "cancelled",
] as const;

/** The event of the Journal at the first writing of each text. */
export const writtenEvents: Record<CoverTextKind, string> = {
  letter: "letter-written",
  message: "message-written",
};

/** What the writing kept and set aside (ADR 0017), for the report. */
export const coverReportSchema = z.object({
  /** The paragraphs about the parcours, with the paths of the Faits they cite. */
  facts: z.array(z.object({ text: z.string(), facts: z.array(z.string()) })),
  /** The paragraphs set aside: nothing backs them. */
  removed: z.array(z.string()),
});

export type CoverReport = z.infer<typeof coverReportSchema>;

/** A text of a Candidature, as written then edited by hand. */
export type CoverTextRow = {
  candidatureId: number;
  kind: CoverTextKind;
  text: string;
  generation: (typeof coverTextGenerations)[number];
  /** Why its last writing failed. */
  error?: string;
  report: CoverReport;
  model?: string;
  inputTokens: number;
  outputTokens: number;
  /** How many times it was written. */
  version: number;
  /** Edited by hand since it was written. */
  edited: boolean;
  /** The letter's PDF kept as sent, by its name in the folder of the CV files. */
  file?: string;
  createdAt: string;
  updatedAt: string;
};

/** Where the writing of a text stands, for the live follow-up. */
export type CoverTextState = {
  candidatureId: number;
  kind: CoverTextKind;
  generation: CoverTextRow["generation"];
};

/** Why a text could not be written or changed. */
export type CoverTextRefusal = "unknown" | "transmission" | "sent" | "running";

const rowSchema = z.object({
  candidature_id: z.number(),
  kind: z.enum(coverTextKinds),
  text: z.string(),
  generation: z.enum(coverTextGenerations),
  error: z.string().nullable(),
  report: z.string(),
  model: z.string().nullable(),
  input_tokens: z.number(),
  output_tokens: z.number(),
  version: z.number(),
  edited: z.number(),
  file: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

function toRow(raw: unknown): CoverTextRow {
  const row = rowSchema.parse(raw);
  return {
    candidatureId: row.candidature_id,
    kind: row.kind,
    text: row.text,
    generation: row.generation,
    ...(row.error ? { error: row.error } : {}),
    report: coverReportSchema.parse(JSON.parse(row.report)),
    ...(row.model ? { model: row.model } : {}),
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    version: row.version,
    edited: row.edited === 1,
    ...(row.file ? { file: row.file } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** The letters and messages of the Candidatures, in the database of the Corpus. */
export function openCoverTextStore(db: DatabaseSync) {
  const now = () => new Date().toISOString();

  function transaction<Result>(work: () => Result): Result {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function get(
    candidatureId: number,
    kind: CoverTextKind,
  ): CoverTextRow | undefined {
    const row = db
      .prepare(
        "SELECT * FROM candidature_texts WHERE candidature_id = ? AND kind = ?",
      )
      .get(candidatureId, kind);
    return row ? toRow(row) : undefined;
  }

  /**
   * Why the texts of this Candidature cannot change, if they cannot: a Transmission
   * has none, and once it left « à envoyer » they are what was sent (same rule as its CV).
   */
  function locked(candidatureId: number): CoverTextRefusal | undefined {
    const candidature = z
      .object({ type: z.string(), status: z.string() })
      .safeParse(
        db
          .prepare("SELECT type, status FROM candidatures WHERE id = ?")
          .get(candidatureId),
      );
    if (!candidature.success) return "unknown";
    if (candidature.data.type === "transmission") return "transmission";
    return candidature.data.status === "a-envoyer" ? undefined : "sent";
  }

  /** Ends a writing under way, and only one: a cancelled one stays cancelled. */
  function end(
    candidatureId: number,
    kind: CoverTextKind,
    generation: "failed" | "cancelled",
    error: string | null,
  ): boolean {
    const changed = db
      .prepare(
        "UPDATE candidature_texts SET generation = ?, error = ?, updated_at = ? WHERE candidature_id = ? AND kind = ? AND generation = 'running'",
      )
      .run(generation, error, now(), candidatureId, kind).changes;
    return Number(changed) > 0;
  }

  return {
    get,

    /**
     * Starts the writing of a text: one per Candidature and format, so writing again
     * replaces it. The text it had stays until the new one is written.
     */
    start(
      candidatureId: number,
      kind: CoverTextKind,
    ): { ok: true } | { ok: false; refusal: CoverTextRefusal } {
      return transaction(() => {
        const refusal = locked(candidatureId);
        if (refusal) return { ok: false as const, refusal };
        if (get(candidatureId, kind)?.generation === "running") {
          return { ok: false as const, refusal: "running" as const };
        }
        const at = now();
        db.prepare(
          `INSERT INTO candidature_texts (candidature_id, kind, generation, created_at, updated_at)
           VALUES (?, ?, 'running', ?, ?)
           ON CONFLICT (candidature_id, kind) DO UPDATE SET generation = 'running', error = NULL, updated_at = excluded.updated_at`,
        ).run(candidatureId, kind, at, at);
        return { ok: true as const };
      });
    },

    /**
     * The text is written: saved with its report and what it cost. The first time, the
     * Journal of the Candidature says so. Nothing for a writing cancelled meanwhile.
     */
    finish(
      candidatureId: number,
      kind: CoverTextKind,
      written: {
        text: string;
        report: CoverReport;
        model: string;
        inputTokens: number;
        outputTokens: number;
      },
    ): boolean {
      return transaction(() => {
        const at = now();
        const changed = db
          .prepare(
            "UPDATE candidature_texts SET text = ?, report = ?, model = ?, input_tokens = ?, output_tokens = ?, generation = 'done', error = NULL, version = version + 1, edited = 0, updated_at = ? WHERE candidature_id = ? AND kind = ? AND generation = 'running'",
          )
          .run(
            written.text,
            JSON.stringify(written.report),
            written.model,
            written.inputTokens,
            written.outputTokens,
            at,
            candidatureId,
            kind,
          ).changes;
        if (Number(changed) === 0) return false;
        const event = writtenEvents[kind];
        const told = db
          .prepare(
            "SELECT 1 FROM journal WHERE candidature_id = ? AND type = ? LIMIT 1",
          )
          .get(candidatureId, event);
        if (!told) {
          db.prepare(
            "INSERT INTO journal (candidature_id, type, data, declared_at, recorded_at) VALUES (?, ?, '{}', ?, ?)",
          ).run(candidatureId, event, parisToday(), at);
        }
        return true;
      });
    },

    fail(candidatureId: number, kind: CoverTextKind, error: string): boolean {
      return end(candidatureId, kind, "failed", error);
    },

    cancel(candidatureId: number, kind: CoverTextKind): boolean {
      return end(candidatureId, kind, "cancelled", null);
    },

    /** Replaces a written text by what Alexandra typed, while it can still change. */
    saveText(
      candidatureId: number,
      kind: CoverTextKind,
      text: string,
    ): { ok: true } | { ok: false; refusal: CoverTextRefusal } {
      return transaction(() => {
        const refusal = locked(candidatureId);
        if (refusal) return { ok: false as const, refusal };
        const row = get(candidatureId, kind);
        if (!row) return { ok: false as const, refusal: "unknown" as const };
        if (row.generation === "running") {
          return { ok: false as const, refusal: "running" as const };
        }
        if (row.text === text) return { ok: true as const };
        db.prepare(
          "UPDATE candidature_texts SET text = ?, edited = 1, updated_at = ? WHERE candidature_id = ? AND kind = ?",
        ).run(text, now(), candidatureId, kind);
        return { ok: true as const };
      });
    },

    /** Notes the PDF kept as sent, or forgets it once the text can change again. */
    setFile(
      candidatureId: number,
      kind: CoverTextKind,
      file: string | undefined,
    ): void {
      db.prepare(
        "UPDATE candidature_texts SET file = ? WHERE candidature_id = ? AND kind = ?",
      ).run(file ?? null, candidatureId, kind);
    },

    /** Where every writing stands, for the live follow-up. */
    states(): CoverTextState[] {
      return z
        .array(
          z.object({
            candidature_id: z.number(),
            kind: z.enum(coverTextKinds),
            generation: z.enum(coverTextGenerations),
          }),
        )
        .parse(
          db
            .prepare(
              "SELECT candidature_id, kind, generation FROM candidature_texts ORDER BY candidature_id, kind",
            )
            .all(),
        )
        .map((row) => ({
          candidatureId: row.candidature_id,
          kind: row.kind,
          generation: row.generation,
        }));
    },
  };
}

export type CoverTextStore = ReturnType<typeof openCoverTextStore>;

/** The letters and messages of the site's database (the same connection as the Corpus). */
export function coverTextStore(): CoverTextStore {
  const store = openCoverTextStore(corpusStore().connection());
  recoverInterruptedCoverTexts(store);
  return store;
}
