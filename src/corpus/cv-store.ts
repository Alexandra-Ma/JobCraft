import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { recoverInterrupted } from "@/generator/background";
import {
  annonceSchema,
  type CvSource,
  cibleSchema,
  type GeneratedCv,
  generatedCvSchema,
  type Report,
  reportSchema,
} from "@/generator/cv";
import {
  foldName,
  hostOf,
  type Plateforme,
  plateformeOf,
} from "@/generator/plateforme";
import type { CvFiles } from "./cv-files";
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

/** A CV of the list: generated (from an Annonce or a Cible) or, later, imported. */
export type CvRow = {
  id: number;
  name: string;
  origin: "generated" | "imported";
  source?: CvSource;
  status: "draft" | "frozen";
  generation: "running" | "done" | "failed" | "cancelled";
  step?: GenerationStep;
  content?: GeneratedCv;
  report?: Report;
  model?: string;
  /** A frozen CV's files, saved as they were sent (ticket 08). */
  files?: CvFiles;
  frozenAt?: string;
  /** The frozen CV this one is a copy of, while it exists. */
  copiedFrom?: { id: number; name: string };
  createdAt: string;
  updatedAt: string;
};

const rowSchema = z.object({
  id: z.number(),
  name: z.string(),
  origin: z.enum(["generated", "imported"]),
  cible: z.string().nullable(),
  annonce_text: z.string().nullable(),
  annonce_url: z.string().nullable(),
  annonce_extraction: z.string().nullable(),
  annonce_company: z.string().nullable(),
  annonce_title: z.string().nullable(),
  annonce_keywords: z.string().nullable(),
  annonce_posted_at: z.string().nullable(),
  annonce_plateforme: z.string().nullable(),
  status: z.enum(["draft", "frozen"]),
  generation: z.enum(["running", "done", "failed", "cancelled"]),
  step: z.enum(generationSteps).nullable(),
  content: z.string().nullable(),
  report: z.string().nullable(),
  model: z.string().nullable(),
  pdf_file: z.string().nullable(),
  docx_file: z.string().nullable(),
  frozen_at: z.string().nullable(),
  copied_from: z.number().nullable(),
  copied_from_name: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

const json = <Schema extends z.ZodType>(schema: Schema, text: string | null) =>
  text === null ? undefined : schema.parse(JSON.parse(text));

/** The Annonce or the Cible of a row, if any. */
function sourceOf(row: z.infer<typeof rowSchema>): CvSource | undefined {
  if (row.annonce_text !== null) {
    const annonce = annonceSchema.parse({
      text: row.annonce_text,
      ...(row.annonce_url ? { url: row.annonce_url } : {}),
      ...(row.annonce_plateforme ? { plateforme: row.annonce_plateforme } : {}),
      extraction: row.annonce_extraction,
      title: row.annonce_title,
      ...(row.annonce_company ? { company: row.annonce_company } : {}),
      keywords: JSON.parse(row.annonce_keywords ?? "[]"),
      ...(row.annonce_posted_at ? { postedAt: row.annonce_posted_at } : {}),
    });
    return { kind: "annonce", annonce };
  }
  const cible = json(cibleSchema, row.cible);
  return cible ? { kind: "cible", cible } : undefined;
}

function toCv(raw: unknown): CvRow {
  const row = rowSchema.parse(raw);
  const source = sourceOf(row);
  const content = json(generatedCvSchema, row.content);
  const report = json(reportSchema, row.report);
  return {
    id: row.id,
    name: row.name,
    origin: row.origin,
    ...(source ? { source } : {}),
    status: row.status,
    generation: row.generation,
    ...(row.step ? { step: row.step } : {}),
    ...(content ? { content } : {}),
    ...(report ? { report } : {}),
    ...(row.model ? { model: row.model } : {}),
    ...(row.pdf_file
      ? {
          files: {
            pdf: row.pdf_file,
            ...(row.docx_file ? { docx: row.docx_file } : {}),
          },
        }
      : {}),
    ...(row.frozen_at ? { frozenAt: row.frozen_at } : {}),
    ...(row.copied_from !== null && row.copied_from_name !== null
      ? { copiedFrom: { id: row.copied_from, name: row.copied_from_name } }
      : {}),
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
    | "generation-cancelled"
    | "frozen"
    | "duplicated"
    | "imported";
  data?: Record<string, unknown>;
};

const select = `
  SELECT cvs.*, cibles.data AS cible,
    annonces.text AS annonce_text, annonces.url AS annonce_url,
    annonces.extraction AS annonce_extraction, annonces.company AS annonce_company,
    annonces.title AS annonce_title, annonces.keywords AS annonce_keywords,
    annonces.posted_at AS annonce_posted_at, plateformes.name AS annonce_plateforme,
    originals.name AS copied_from_name
  FROM cvs
  LEFT JOIN cibles ON cibles.id = cvs.cible_id
  LEFT JOIN annonces ON annonces.id = cvs.annonce_id
  LEFT JOIN plateformes ON plateformes.id = annonces.plateforme_id
  LEFT JOIN cvs AS originals ON originals.id = cvs.copied_from`;

const plateformeRows = z.array(
  z.object({ id: z.number(), name: z.string(), domains: z.string() }),
);

/** The CV and their Journal, in the database of the Corpus. */
export function openCvStore(db: DatabaseSync) {
  const now = () => new Date().toISOString();

  function record(cvId: number, event: JournalEvent) {
    const at = now();
    db.prepare(
      "INSERT INTO journal (cv_id, type, data, declared_at, recorded_at) VALUES (?, ?, ?, ?, ?)",
    ).run(cvId, event.type, JSON.stringify(event.data ?? {}), at, at);
  }

  function plateformes(): Plateforme[] {
    return plateformeRows
      .parse(
        db
          .prepare("SELECT id, name, domains FROM plateformes ORDER BY name")
          .all(),
      )
      .map((row) => ({
        id: row.id,
        name: row.name,
        domains: z.array(z.string()).parse(JSON.parse(row.domains)),
      }));
  }

  /**
   * The Plateforme of that name (case and accents ignored), created if new. A link no
   * Plateforme knows teaches it its domain, to preselect it next time.
   */
  function plateformeFor(name: string, url?: string): number {
    const all = plateformes();
    const id =
      all.find((plateforme) => foldName(plateforme.name) === foldName(name))
        ?.id ??
      Number(
        db
          .prepare(
            "INSERT INTO plateformes (name, domains, created_at) VALUES (?, '[]', ?)",
          )
          .run(name.trim(), now()).lastInsertRowid,
      );
    const host = url ? hostOf(url) : undefined;
    if (url && host && !plateformeOf(all, url)) {
      const domains = all.find((plateforme) => plateforme.id === id)?.domains;
      db.prepare("UPDATE plateformes SET domains = ? WHERE id = ?").run(
        JSON.stringify([...(domains ?? []), host]),
        id,
      );
    }
    return id;
  }

  return {
    /** The Plateformes known, by name: offered when an Annonce is checked. */
    plateformes,

    /** A new CV, generation running, for this Annonce or this Cible. */
    start(source: CvSource, name: string): number {
      const at = now();
      let annonceId: number | null = null;
      let cibleId: number | null = null;
      if (source.kind === "annonce") {
        const { annonce } = source;
        annonceId = Number(
          db
            .prepare(
              "INSERT INTO annonces (text, url, plateforme_id, extraction, company, title, keywords, posted_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            )
            .run(
              annonce.text,
              annonce.url ?? null,
              annonce.plateforme
                ? plateformeFor(annonce.plateforme, annonce.url)
                : null,
              annonce.extraction,
              annonce.company ?? null,
              annonce.title,
              JSON.stringify(annonce.keywords),
              annonce.postedAt ?? null,
              at,
            ).lastInsertRowid,
        );
      } else {
        cibleId = Number(
          db
            .prepare("INSERT INTO cibles (data, created_at) VALUES (?, ?)")
            .run(JSON.stringify(source.cible), at).lastInsertRowid,
        );
      }
      const cvId = Number(
        db
          .prepare(
            "INSERT INTO cvs (name, origin, annonce_id, cible_id, status, generation, created_at, updated_at) VALUES (?, 'generated', ?, ?, 'draft', 'running', ?, ?)",
          )
          .run(name, annonceId, cibleId, at, at).lastInsertRowid,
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

    /**
     * Saves what Alexandra changed in a draft CV (ticket 06): its name and its content.
     * Refused (`false`) for a CV still being generated, or frozen.
     */
    saveEdit(cvId: number, name: string, content: GeneratedCv): boolean {
      const changed = db
        .prepare(
          "UPDATE cvs SET name = ?, content = ?, updated_at = ? WHERE id = ? AND status = 'draft' AND generation = 'done'",
        )
        .run(name, JSON.stringify(content), now(), cvId).changes;
      return Number(changed) > 0;
    },

    /**
     * Freezes a draft once written, with the files rendered for it (ticket 08): its
     * content no longer changes. Refused (`false`) for any other CV.
     */
    freeze(cvId: number, files: Required<CvFiles>): boolean {
      const at = now();
      const changed = db
        .prepare(
          "UPDATE cvs SET status = 'frozen', pdf_file = ?, docx_file = ?, frozen_at = ?, updated_at = ? WHERE id = ? AND status = 'draft' AND generation = 'done'",
        )
        .run(files.pdf, files.docx, at, at, cvId).changes;
      if (changed) record(cvId, { type: "frozen" });
      return Number(changed) > 0;
    },

    /**
     * A CV importé (ticket 09): a PDF made elsewhere, frozen by nature, without content
     * or report. Its file, `<id>.pdf`, is the caller's to write; `remove` undoes it.
     */
    importPdf(name: string): { id: number; file: string } {
      const at = now();
      const id = Number(
        db
          .prepare(
            "INSERT INTO cvs (name, origin, status, generation, frozen_at, created_at, updated_at) VALUES (?, 'imported', 'frozen', 'done', ?, ?, ?)",
          )
          .run(name, at, at, at).lastInsertRowid,
      );
      const file = `${id}.pdf`;
      db.prepare("UPDATE cvs SET pdf_file = ? WHERE id = ?").run(file, id);
      record(id, { type: "imported" });
      return { id, file };
    },

    /** Renames a frozen CV: its name is a private label, not what was sent. */
    rename(cvId: number, name: string): boolean {
      const changed = db
        .prepare(
          "UPDATE cvs SET name = ?, updated_at = ? WHERE id = ? AND status = 'frozen'",
        )
        .run(name, now(), cvId).changes;
      return Number(changed) > 0;
    },

    /**
     * A new draft from a frozen CV, « Copie de … », linked to it: the same content,
     * without its Annonce or its Cible, so without a report (Alexandra's decision of
     * 2026-10-30). Undefined for a CV that is not frozen.
     */
    duplicate(cvId: number): number | undefined {
      const original = z
        .object({
          name: z.string(),
          content: z.string(),
          model: z.string().nullable(),
        })
        .safeParse(
          db
            .prepare(
              "SELECT name, content, model FROM cvs WHERE id = ? AND status = 'frozen' AND content IS NOT NULL",
            )
            .get(cvId),
        );
      if (!original.success) return undefined;
      const at = now();
      const copyId = Number(
        db
          .prepare(
            "INSERT INTO cvs (name, origin, status, generation, content, model, copied_from, created_at, updated_at) VALUES (?, 'generated', 'draft', 'done', ?, ?, ?, ?, ?)",
          )
          .run(
            `Copie de ${original.data.name}`,
            original.data.content,
            original.data.model,
            cvId,
            at,
            at,
          ).lastInsertRowid,
      );
      record(copyId, { type: "duplicated", data: { from: cvId } });
      return copyId;
    },

    /** Starts again a generation that failed or was cancelled, for the same source. */
    restart(cvId: number) {
      db.prepare(
        "UPDATE cvs SET generation = 'running', step = NULL, content = NULL, report = NULL, updated_at = ? WHERE id = ?",
      ).run(now(), cvId);
      record(cvId, { type: "generation-started" });
    },

    /**
     * Deletes a CV, its Annonce or its Cible, and its lines of the Journal (they only
     * tell its own story). Its generation, if any, must be cancelled first; a frozen
     * CV's files are the caller's to remove.
     * Step 3: an Annonce a Candidature uses will have to stay.
     */
    remove(cvId: number) {
      const links = z
        .object({
          cible_id: z.number().nullable(),
          annonce_id: z.number().nullable(),
        })
        .safeParse(
          db
            .prepare("SELECT cible_id, annonce_id FROM cvs WHERE id = ?")
            .get(cvId),
        );
      db.exec("BEGIN IMMEDIATE");
      try {
        db.prepare("DELETE FROM journal WHERE cv_id = ?").run(cvId);
        // Its copies stay, no longer linked to it.
        db.prepare(
          "UPDATE cvs SET copied_from = NULL WHERE copied_from = ?",
        ).run(cvId);
        db.prepare("DELETE FROM cvs WHERE id = ?").run(cvId);
        if (links.success && links.data.cible_id !== null) {
          db.prepare("DELETE FROM cibles WHERE id = ?").run(
            links.data.cible_id,
          );
        }
        if (links.success && links.data.annonce_id !== null) {
          db.prepare("DELETE FROM annonces WHERE id = ?").run(
            links.data.annonce_id,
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
