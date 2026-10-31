import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { corpusStore } from "./store.ts";

/** What a Candidature is: an answer to an Annonce, spontaneous, or a Transmission. */
export const candidatureTypes = [
  "annonce",
  "spontanee",
  "transmission",
] as const;

export type CandidatureType = (typeof candidatureTypes)[number];

export const candidatureTypeLabels: Record<CandidatureType, string> = {
  annonce: "Réponse à une Annonce",
  spontanee: "Candidature spontanée",
  transmission: "Transmission",
};

/** Where a Candidature stands, the same for the three types. */
export const candidatureStatuses = [
  "a-envoyer",
  "envoyee",
  "relancee",
  "entretien",
  "refusee",
  "offre",
  "abandonnee",
] as const;

export type CandidatureStatus = (typeof candidatureStatuses)[number];

export const candidatureStatusLabels: Record<CandidatureStatus, string> = {
  "a-envoyer": "à envoyer",
  envoyee: "envoyée",
  relancee: "relancée",
  entretien: "entretien",
  refusee: "refusée",
  offre: "offre",
  abandonnee: "abandonnée",
};

/** The Candidatures without an Annonce: their recipient is typed. */
export const directTypes = ["spontanee", "transmission"] as const;

export type DirectType = (typeof directTypes)[number];

/** The statuses a Candidature starts with: the next ones come from the tracking. */
export const firstStatuses = ["a-envoyer", "envoyee"] as const;

export type FirstStatus = (typeof firstStatuses)[number];

/** A Candidature as listed: its Annonce's job and company when it answers one. */
export type CandidatureRow = {
  id: number;
  type: CandidatureType;
  annonceId?: number;
  /** The company or body it goes to: the Annonce's company for an answer. */
  recipient?: string;
  /** The job: the Annonce's for an answer. */
  title?: string;
  status: CandidatureStatus;
  /** The declared date of its last change of status, `YYYY-MM-DD`. */
  statusAt: string;
  sentAt?: string;
  cv?: { id: number; name: string; frozen: boolean };
  notes: string;
  createdAt: string;
  updatedAt: string;
};

/** A line of a Candidature's Journal (ADR 0006). */
export type CandidatureEvent = {
  id: number;
  type: string;
  data: Record<string, unknown>;
  declaredAt: string;
  recordedAt: string;
};

/** Why a Candidature could not be created. */
export type CreateRefusal =
  | "annonce-unknown"
  | "annonce-dead"
  | "annonce-answered"
  | "cv-unknown"
  | "cv-draft";

const rowSchema = z.object({
  id: z.number(),
  type: z.enum(candidatureTypes),
  annonce_id: z.number().nullable(),
  recipient: z.string().nullable(),
  title: z.string().nullable(),
  annonce_company: z.string().nullable(),
  annonce_title: z.string().nullable(),
  status: z.enum(candidatureStatuses),
  status_at: z.string(),
  sent_at: z.string().nullable(),
  cv_id: z.number().nullable(),
  cv_name: z.string().nullable(),
  cv_status: z.enum(["draft", "frozen"]).nullable(),
  notes: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

const select = `
  SELECT candidatures.*,
    annonces.company AS annonce_company, annonces.title AS annonce_title,
    cvs.name AS cv_name, cvs.status AS cv_status
  FROM candidatures
  LEFT JOIN annonces ON annonces.id = candidatures.annonce_id
  LEFT JOIN cvs ON cvs.id = candidatures.cv_id`;

function toRow(raw: unknown): CandidatureRow {
  const row = rowSchema.parse(raw);
  const recipient = row.annonce_company ?? row.recipient;
  const title = row.annonce_title ?? row.title;
  return {
    id: row.id,
    type: row.type,
    ...(row.annonce_id !== null ? { annonceId: row.annonce_id } : {}),
    ...(recipient ? { recipient } : {}),
    ...(title ? { title } : {}),
    status: row.status,
    statusAt: row.status_at,
    ...(row.sent_at ? { sentAt: row.sent_at } : {}),
    ...(row.cv_id !== null && row.cv_name !== null
      ? {
          cv: {
            id: row.cv_id,
            name: row.cv_name,
            frozen: row.cv_status === "frozen",
          },
        }
      : {}),
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** How a Candidature is named in lists and links: its job, then where it goes. */
export function candidatureLabel(
  row: Pick<CandidatureRow, "title" | "recipient" | "type">,
): string {
  return (
    [row.title, row.recipient].filter(Boolean).join(" · ") ||
    candidatureTypeLabels[row.type]
  );
}

/** The calendar day in Paris, `YYYY-MM-DD`: the default declared date. */
export function parisToday(date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(
    date,
  );
}

/** The Candidatures and their Journal, in the database of the Corpus. */
export function openCandidatureStore(db: DatabaseSync) {
  const now = () => new Date().toISOString();

  function record(
    candidatureId: number,
    type: string,
    data: Record<string, unknown>,
    declaredAt: string,
  ) {
    db.prepare(
      "INSERT INTO journal (candidature_id, type, data, declared_at, recorded_at) VALUES (?, ?, ?, ?, ?)",
    ).run(candidatureId, type, JSON.stringify(data), declaredAt, now());
  }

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

  /**
   * Why this CV cannot go with a Candidature starting with this status, if it cannot:
   * unknown, or a draft for a Candidature already sent (what was sent is what the link
   * shows: a frozen CV, never a draft).
   */
  function cvRefusal(
    cvId: number,
    status: FirstStatus,
  ): "cv-unknown" | "cv-draft" | undefined {
    const cv = z
      .object({ status: z.enum(["draft", "frozen"]) })
      .safeParse(db.prepare("SELECT status FROM cvs WHERE id = ?").get(cvId));
    if (!cv.success) return "cv-unknown";
    return status !== "a-envoyer" && cv.data.status !== "frozen"
      ? "cv-draft"
      : undefined;
  }

  return {
    /**
     * The Candidature of an Annonce (ticket 05): the Annonce becomes « retenue »; the
     * CV, if any, may be a draft only while the Candidature is « à envoyer ». Its
     * Journal starts with its creation, its CV and its first status, dated `sentAt`
     * once sent, today otherwise.
     */
    createForAnnonce(input: {
      annonceId: number;
      cvId?: number;
      status: FirstStatus;
      sentAt?: string;
    }): { ok: true; id: number } | { ok: false; refusal: CreateRefusal } {
      return transaction(() => {
        const annonce = z
          .object({ status: z.string() })
          .safeParse(
            db
              .prepare("SELECT status FROM annonces WHERE id = ?")
              .get(input.annonceId),
          );
        if (!annonce.success) {
          return { ok: false as const, refusal: "annonce-unknown" as const };
        }
        if (annonce.data.status === "retenue") {
          return { ok: false as const, refusal: "annonce-answered" as const };
        }
        if (!["a-traiter", "ecartee"].includes(annonce.data.status)) {
          return { ok: false as const, refusal: "annonce-dead" as const };
        }
        if (input.cvId !== undefined) {
          const cv = z
            .object({ status: z.enum(["draft", "frozen"]) })
            .safeParse(
              db.prepare("SELECT status FROM cvs WHERE id = ?").get(input.cvId),
            );
          if (!cv.success) {
            return { ok: false as const, refusal: "cv-unknown" as const };
          }
          // What was sent is what the link shows: a frozen CV, never a draft.
          if (input.status !== "a-envoyer" && cv.data.status !== "frozen") {
            return { ok: false as const, refusal: "cv-draft" as const };
          }
        }
        const at = now();
        const today = parisToday();
        const statusAt =
          input.status === "envoyee" ? (input.sentAt ?? today) : today;
        const id = Number(
          db
            .prepare(
              "INSERT INTO candidatures (type, annonce_id, status, status_at, sent_at, cv_id, created_at, updated_at) VALUES ('annonce', ?, ?, ?, ?, ?, ?, ?)",
            )
            .run(
              input.annonceId,
              input.status,
              statusAt,
              input.status === "envoyee" ? statusAt : null,
              input.cvId ?? null,
              at,
              at,
            ).lastInsertRowid,
        );
        db.prepare(
          "UPDATE annonces SET status = 'retenue', status_at = ? WHERE id = ?",
        ).run(at, input.annonceId);
        record(id, "created", { type: "annonce" }, today);
        if (input.cvId !== undefined) {
          record(id, "cv-attached", { cv: input.cvId }, today);
        }
        record(id, "status", { from: null, to: input.status }, statusAt);
        return { ok: true as const, id };
      });
    },

    /**
     * A Candidature spontanée or a Transmission (ticket 06): no Annonce, its recipient
     * typed (required) and its job (optional). Same rule for the CV and the same first
     * events in its Journal as an answer to an Annonce.
     */
    createDirect(input: {
      type: DirectType;
      recipient: string;
      title?: string;
      cvId?: number;
      status: FirstStatus;
      sentAt?: string;
    }): { ok: true; id: number } | { ok: false; refusal: CreateRefusal } {
      return transaction(() => {
        const refusal =
          input.cvId === undefined
            ? undefined
            : cvRefusal(input.cvId, input.status);
        if (refusal) return { ok: false as const, refusal };
        const at = now();
        const today = parisToday();
        const statusAt =
          input.status === "envoyee" ? (input.sentAt ?? today) : today;
        const id = Number(
          db
            .prepare(
              "INSERT INTO candidatures (type, recipient, title, status, status_at, sent_at, cv_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            )
            .run(
              input.type,
              input.recipient,
              input.title ?? null,
              input.status,
              statusAt,
              input.status === "envoyee" ? statusAt : null,
              input.cvId ?? null,
              at,
              at,
            ).lastInsertRowid,
        );
        record(id, "created", { type: input.type }, today);
        if (input.cvId !== undefined) {
          record(id, "cv-attached", { cv: input.cvId }, today);
        }
        record(id, "status", { from: null, to: input.status }, statusAt);
        return { ok: true as const, id };
      });
    },

    /** Every Candidature: those still to send first, then the last sent first. */
    list(): CandidatureRow[] {
      return db
        .prepare(
          `${select} ORDER BY candidatures.sent_at IS NOT NULL, candidatures.sent_at DESC, candidatures.id DESC`,
        )
        .all()
        .map(toRow);
    },

    get(id: number): CandidatureRow | undefined {
      const row = db.prepare(`${select} WHERE candidatures.id = ?`).get(id);
      return row ? toRow(row) : undefined;
    },

    /** The Candidature answering an Annonce, if it has one. */
    forAnnonce(annonceId: number): CandidatureRow | undefined {
      const row = db
        .prepare(`${select} WHERE candidatures.annonce_id = ?`)
        .get(annonceId);
      return row ? toRow(row) : undefined;
    },

    /** The Candidatures a CV was sent with, or is ready for. */
    withCv(cvId: number): CandidatureRow[] {
      return db
        .prepare(
          `${select} WHERE candidatures.cv_id = ? ORDER BY candidatures.id`,
        )
        .all(cvId)
        .map(toRow);
    },

    /** What happened to a Candidature, in order. */
    journal(candidatureId: number): CandidatureEvent[] {
      return z
        .array(
          z.object({
            id: z.number(),
            type: z.string(),
            data: z.string(),
            declared_at: z.string(),
            recorded_at: z.string(),
          }),
        )
        .parse(
          db
            .prepare(
              "SELECT id, type, data, declared_at, recorded_at FROM journal WHERE candidature_id = ? ORDER BY id",
            )
            .all(candidatureId),
        )
        .map((event) => ({
          id: event.id,
          type: event.type,
          data: z.record(z.string(), z.unknown()).parse(JSON.parse(event.data)),
          declaredAt: event.declared_at,
          recordedAt: event.recorded_at,
        }));
    },
  };
}

export type CandidatureStore = ReturnType<typeof openCandidatureStore>;

/** The Candidatures of the site's database (the same connection as the Corpus). */
export function candidatureStore(): CandidatureStore {
  return openCandidatureStore(corpusStore().connection());
}
