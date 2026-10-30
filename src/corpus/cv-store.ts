import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { recoverInterrupted } from "@/generator/background";
import {
  type Cible,
  cibleSchema,
  type GeneratedCv,
  generatedCvSchema,
  type Report,
  reportSchema,
} from "@/generator/cv";
import { corpusStore } from "./store";

/** The steps of a generation, in order (ADR 0005). */
export const generationSteps = [
  "analysis",
  "selection",
  "writing",
  "report",
] as const;

export type GenerationStep = (typeof generationSteps)[number];

/** Where a generation stands: what the Backoffice follows live. */
export type GenerationState = {
  id: number;
  name: string;
  generation: CvRow["generation"];
  step?: GenerationStep;
};

/** A CV of the list: generated (from a Cible for now) or, later, imported. */
export type CvRow = {
  id: number;
  name: string;
  origin: "generated" | "imported";
  cible?: Cible;
  status: "draft" | "frozen";
  generation: "running" | "done" | "failed" | "cancelled";
  step?: GenerationStep;
  content?: GeneratedCv;
  report?: Report;
  model?: string;
  createdAt: string;
  updatedAt: string;
};

const rowSchema = z.object({
  id: z.number(),
  name: z.string(),
  origin: z.enum(["generated", "imported"]),
  cible: z.string().nullable(),
  status: z.enum(["draft", "frozen"]),
  generation: z.enum(["running", "done", "failed", "cancelled"]),
  step: z.enum(generationSteps).nullable(),
  content: z.string().nullable(),
  report: z.string().nullable(),
  model: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

const json = <Schema extends z.ZodType>(schema: Schema, text: string | null) =>
  text === null ? undefined : schema.parse(JSON.parse(text));

function toCv(raw: unknown): CvRow {
  const row = rowSchema.parse(raw);
  const cible = json(cibleSchema, row.cible);
  const content = json(generatedCvSchema, row.content);
  const report = json(reportSchema, row.report);
  return {
    id: row.id,
    name: row.name,
    origin: row.origin,
    ...(cible ? { cible } : {}),
    status: row.status,
    generation: row.generation,
    ...(row.step ? { step: row.step } : {}),
    ...(content ? { content } : {}),
    ...(report ? { report } : {}),
    ...(row.model ? { model: row.model } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** A line of the Journal (ADR 0006): what happened to a CV, appended, never rewritten. */
export type JournalEvent = {
  type:
    | "generation-started"
    | "generation-done"
    | "generation-failed"
    | "generation-cancelled";
  data?: Record<string, unknown>;
};

const select = `SELECT cvs.*, cibles.data AS cible FROM cvs LEFT JOIN cibles ON cibles.id = cvs.cible_id`;

/** The CV and their Journal, in the database of the Corpus. */
export function openCvStore(db: DatabaseSync) {
  const now = () => new Date().toISOString();

  function record(cvId: number, event: JournalEvent) {
    const at = now();
    db.prepare(
      "INSERT INTO journal (cv_id, type, data, declared_at, recorded_at) VALUES (?, ?, ?, ?, ?)",
    ).run(cvId, event.type, JSON.stringify(event.data ?? {}), at, at);
  }

  return {
    /** A new CV, generation running, for this Cible. */
    start(cible: Cible, name: string): number {
      const at = now();
      const cibleId = Number(
        db
          .prepare("INSERT INTO cibles (data, created_at) VALUES (?, ?)")
          .run(JSON.stringify(cible), at).lastInsertRowid,
      );
      const cvId = Number(
        db
          .prepare(
            "INSERT INTO cvs (name, origin, cible_id, status, generation, created_at, updated_at) VALUES (?, 'generated', ?, 'draft', 'running', ?, ?)",
          )
          .run(name, cibleId, at, at).lastInsertRowid,
      );
      record(cvId, { type: "generation-started" });
      return cvId;
    },

    finish(
      cvId: number,
      result: {
        content: GeneratedCv;
        report: Report;
        model: string;
        inputTokens: number;
        outputTokens: number;
      },
    ) {
      const changed = db
        .prepare(
          "UPDATE cvs SET generation = 'done', content = ?, report = ?, model = ?, input_tokens = ?, output_tokens = ?, updated_at = ? WHERE id = ? AND generation = 'running'",
        )
        .run(
          JSON.stringify(result.content),
          JSON.stringify(result.report),
          result.model,
          result.inputTokens,
          result.outputTokens,
          now(),
          cvId,
        ).changes;
      // A cancelled generation stays cancelled, whatever the Provider answers late.
      if (changed) {
        record(cvId, {
          type: "generation-done",
          data: { model: result.model },
        });
      }
    },

    fail(cvId: number, reason: string) {
      const changed = db
        .prepare(
          "UPDATE cvs SET generation = 'failed', updated_at = ? WHERE id = ? AND generation = 'running'",
        )
        .run(now(), cvId).changes;
      if (changed)
        record(cvId, { type: "generation-failed", data: { reason } });
    },

    /** The step reached, while the generation runs. */
    step(cvId: number, step: GenerationStep) {
      db.prepare(
        "UPDATE cvs SET step = ?, updated_at = ? WHERE id = ? AND generation = 'running'",
      ).run(step, now(), cvId);
    },

    /** Cancelled by Alexandra: only a generation still running can be. */
    cancel(cvId: number): boolean {
      const changed = db
        .prepare(
          "UPDATE cvs SET generation = 'cancelled', updated_at = ? WHERE id = ? AND generation = 'running'",
        )
        .run(now(), cvId).changes;
      if (changed) record(cvId, { type: "generation-cancelled" });
      return Number(changed) > 0;
    },

    /** Starts again a generation that failed or was cancelled, for the same Cible. */
    restart(cvId: number) {
      db.prepare(
        "UPDATE cvs SET generation = 'running', step = NULL, content = NULL, report = NULL, updated_at = ? WHERE id = ?",
      ).run(now(), cvId);
      record(cvId, { type: "generation-started" });
    },

    /**
     * Deletes a CV, its Cible and its lines of the Journal (they only tell its own
     * story). Its generation, if any, must be cancelled first.
     */
    remove(cvId: number) {
      const cibleId = z
        .object({ cible_id: z.number().nullable() })
        .safeParse(
          db.prepare("SELECT cible_id FROM cvs WHERE id = ?").get(cvId),
        );
      db.exec("BEGIN IMMEDIATE");
      try {
        db.prepare("DELETE FROM journal WHERE cv_id = ?").run(cvId);
        db.prepare("DELETE FROM cvs WHERE id = ?").run(cvId);
        if (cibleId.success && cibleId.data.cible_id !== null) {
          db.prepare("DELETE FROM cibles WHERE id = ?").run(
            cibleId.data.cible_id,
          );
        }
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },

    /** Where every generation stands, for the live follow-up. */
    states(): GenerationState[] {
      return z
        .array(
          z.object({
            id: z.number(),
            name: z.string(),
            generation: z.enum(["running", "done", "failed", "cancelled"]),
            step: z.enum(generationSteps).nullable(),
          }),
        )
        .parse(
          db
            .prepare("SELECT id, name, generation, step FROM cvs ORDER BY id")
            .all(),
        )
        .map(({ step, ...state }) => ({ ...state, ...(step ? { step } : {}) }));
    },

    /** The last reason a generation failed, for the CV page. */
    failure(cvId: number): string | undefined {
      const row = db
        .prepare(
          "SELECT data FROM journal WHERE cv_id = ? AND type = 'generation-failed' ORDER BY id DESC LIMIT 1",
        )
        .get(cvId);
      const parsed = z.object({ data: z.string() }).safeParse(row);
      if (!parsed.success) return undefined;
      const reason = z
        .object({ reason: z.string() })
        .safeParse(JSON.parse(parsed.data.data));
      return reason.success ? reason.data.reason : undefined;
    },

    /** Every CV, the most recent first. */
    list(): CvRow[] {
      return db
        .prepare(`${select} ORDER BY cvs.created_at DESC, cvs.id DESC`)
        .all()
        .map(toCv);
    },

    get(cvId: number): CvRow | undefined {
      const row = db.prepare(`${select} WHERE cvs.id = ?`).get(cvId);
      return row ? toCv(row) : undefined;
    },

    journal(cvId: number): { type: string; recordedAt: string }[] {
      return z
        .array(z.object({ type: z.string(), recorded_at: z.string() }))
        .parse(
          db
            .prepare(
              "SELECT type, recorded_at FROM journal WHERE cv_id = ? ORDER BY id",
            )
            .all(cvId),
        )
        .map((event) => ({ type: event.type, recordedAt: event.recorded_at }));
    },
  };
}

export type CvStore = ReturnType<typeof openCvStore>;

/** The CV store of the site's database (the same connection as the Corpus). */
export function cvStore(): CvStore {
  const store = openCvStore(corpusStore().connection());
  recoverInterrupted(store);
  return store;
}
