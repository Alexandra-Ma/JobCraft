import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import {
  type Cible,
  cibleSchema,
  type GeneratedCv,
  generatedCvSchema,
  type Report,
  reportSchema,
} from "@/generator/cv";
import { corpusStore } from "./store";

/** A CV of the list: generated (from a Cible for now) or, later, imported. */
export type CvRow = {
  id: number;
  name: string;
  origin: "generated" | "imported";
  cible?: Cible;
  status: "draft" | "frozen";
  generation: "running" | "done" | "failed" | "cancelled";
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
    ...(content ? { content } : {}),
    ...(report ? { report } : {}),
    ...(row.model ? { model: row.model } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** A line of the Journal (ADR 0006): what happened to a CV, appended, never rewritten. */
export type JournalEvent = {
  type: "generation-started" | "generation-done" | "generation-failed";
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
      db.prepare(
        "UPDATE cvs SET generation = 'done', content = ?, report = ?, model = ?, input_tokens = ?, output_tokens = ?, updated_at = ? WHERE id = ?",
      ).run(
        JSON.stringify(result.content),
        JSON.stringify(result.report),
        result.model,
        result.inputTokens,
        result.outputTokens,
        now(),
        cvId,
      );
      record(cvId, { type: "generation-done", data: { model: result.model } });
    },

    fail(cvId: number, reason: string) {
      db.prepare(
        "UPDATE cvs SET generation = 'failed', updated_at = ? WHERE id = ?",
      ).run(now(), cvId);
      record(cvId, { type: "generation-failed", data: { reason } });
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
  return openCvStore(corpusStore().connection());
}
