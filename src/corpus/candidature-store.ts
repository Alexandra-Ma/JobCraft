import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { StatsEvent } from "./candidature-stats.ts";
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
  /** What Alexandra adds for the letter and the message: the company, her motivation. */
  precisions: string;
  /**
   * Its Annonce is published by an Intermédiaire: the company it names is the firm, the
   * employer is not named. The letter and the message are written accordingly.
   */
  viaIntermediary: boolean;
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
  precisions: z.string(),
  via_intermediary: z.number(),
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
    precisions: row.precisions,
    viaIntermediary: row.via_intermediary === 1,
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

/** The last event of a Candidature's Journal: its kind, the status reached, its date. */
export type LastEvent = { type: string; to?: string; declaredAt: string };

/** How long a change of status or a Relance can be undone, in milliseconds. */
export const undoDelay = 10_000;

/** A Candidature as the Liste shows it (ticket 07): its Relances, its offer's date. */
export type TrackedCandidature = CandidatureRow & {
  /** The declared dates of its Relances, in order. */
  relances: string[];
  /** The date of its Annonce: published, otherwise added. */
  offerDate?: string;
};

/** Why a change of status or a Relance was refused. */
export type ChangeRefusal = "unknown" | "same" | "cv-draft" | "not-sent";

/** A change of status or a Relance: its event, to undo it, or why it was refused. */
export type ChangeResult =
  | { ok: true; eventId: number }
  | { ok: false; refusal: ChangeRefusal };

/** Why the CV of a Candidature could not be changed. */
export type CvChangeRefusal = "unknown" | "same" | "cv-unknown" | "sent";

/** What a change replaced, kept in its event to undo it. */
const beforeSchema = z.object({
  status: z.enum(candidatureStatuses),
  statusAt: z.string(),
  sentAt: z.string().nullable(),
});

/** The calendar day in Paris, `YYYY-MM-DD`: the default declared date. */
export function parisToday(date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(
    date,
  );
}

/** Calendar days from one `YYYY-MM-DD` to another. */
export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

/** The statuses of a Candidature waiting for news: days without news count for them. */
export const waitingStatuses: readonly CandidatureStatus[] = [
  "envoyee",
  "relancee",
  "entretien",
];

/** The statuses and types followed up (ticket 09): a Transmission never is. */
const followedUpStatuses: readonly CandidatureStatus[] = [
  "envoyee",
  "relancee",
];
const followedUpTypes: readonly CandidatureType[] = ["annonce", "spontanee"];

/**
 * Days without news of a Candidature waiting for some: since the declared date of its
 * last change of status or its last Relance. `undefined` for any other status.
 */
export function daysWithoutNews(
  row: Pick<CandidatureRow, "status" | "statusAt">,
  today = parisToday(),
): number | undefined {
  return waitingStatuses.includes(row.status)
    ? Math.max(0, daysBetween(row.statusAt, today))
    : undefined;
}

/**
 * Whether a Candidature is to follow up: an answer to an Annonce or spontaneous, sent
 * or followed up already, without news for `threshold` days or more.
 */
export function isToRelance(
  row: Pick<CandidatureRow, "type" | "status" | "statusAt">,
  threshold: number,
  today = parisToday(),
): boolean {
  return (
    followedUpTypes.includes(row.type) &&
    followedUpStatuses.includes(row.status) &&
    daysBetween(row.statusAt, today) >= threshold
  );
}

/** The Candidatures to follow up among `rows` (ticket 09): the longest waiting first. */
export function toRelance<Row extends CandidatureRow>(
  rows: Row[],
  threshold: number,
  today = parisToday(),
): Row[] {
  return rows
    .filter((row) => isToRelance(row, threshold, today))
    .toSorted((a, b) => a.statusAt.localeCompare(b.statusAt) || a.id - b.id);
}

/** The Candidatures and their Journal, in the database of the Corpus. */
export function openCandidatureStore(db: DatabaseSync) {
  const now = () => new Date().toISOString();

  function record(
    candidatureId: number,
    type: string,
    data: Record<string, unknown>,
    declaredAt: string,
  ): number {
    return Number(
      db
        .prepare(
          "INSERT INTO journal (candidature_id, type, data, declared_at, recorded_at) VALUES (?, ?, ?, ?, ?)",
        )
        .run(candidatureId, type, JSON.stringify(data), declaredAt, now())
        .lastInsertRowid,
    );
  }

  /** Where a Candidature stands, and what a change replaces (kept to undo it). */
  function currentOf(candidatureId: number) {
    const row = z
      .object({
        status: z.enum(candidatureStatuses),
        status_at: z.string(),
        sent_at: z.string().nullable(),
        cv_id: z.number().nullable(),
        cv_status: z.enum(["draft", "frozen"]).nullable(),
      })
      .safeParse(
        db
          .prepare(
            "SELECT candidatures.status, candidatures.status_at, candidatures.sent_at, candidatures.cv_id, cvs.status AS cv_status FROM candidatures LEFT JOIN cvs ON cvs.id = candidatures.cv_id WHERE candidatures.id = ?",
          )
          .get(candidatureId),
      );
    if (!row.success) return undefined;
    return {
      status: row.data.status,
      sentAt: row.data.sent_at,
      cvId: row.data.cv_id,
      cvDraft: row.data.cv_status === "draft",
      before: {
        status: row.data.status,
        statusAt: row.data.status_at,
        sentAt: row.data.sent_at,
      },
    };
  }

  /**
   * A Relance on a declared date, for a Candidature sent or already relancée: one
   * event each time; the status becomes « relancée » and the days without news start
   * again from it.
   */
  function relance(candidatureId: number, declaredAt: string): ChangeResult {
    return transaction(() => {
      const current = currentOf(candidatureId);
      if (!current) return { ok: false as const, refusal: "unknown" as const };
      if (current.status !== "envoyee" && current.status !== "relancee") {
        return { ok: false as const, refusal: "not-sent" as const };
      }
      db.prepare(
        "UPDATE candidatures SET status = 'relancee', status_at = ?, updated_at = ? WHERE id = ?",
      ).run(declaredAt, now(), candidatureId);
      const eventId = record(
        candidatureId,
        "relance",
        { from: current.status, before: current.before },
        declaredAt,
      );
      return { ok: true as const, eventId };
    });
  }

  /** The declared dates of the Relances of every Candidature, in order. */
  function relancesByCandidature() {
    const byCandidature = new Map<number, string[]>();
    for (const event of z
      .array(z.object({ candidature_id: z.number(), declared_at: z.string() }))
      .parse(
        db
          .prepare(
            "SELECT candidature_id, declared_at FROM journal WHERE type = 'relance' AND candidature_id IS NOT NULL ORDER BY declared_at, id",
          )
          .all(),
      )) {
      byCandidature.set(event.candidature_id, [
        ...(byCandidature.get(event.candidature_id) ?? []),
        event.declared_at,
      ]);
    }
    return byCandidature;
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
          // Kept after all: the Motif it was set aside for is gone.
          "UPDATE annonces SET status = 'retenue', status_at = ?, status_reason = NULL WHERE id = ?",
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

    // Ticket 07: following a Candidature.

    /**
     * Every Candidature with what the Liste shows besides: its Relances, the date of
     * its offer. Those to send first, by date of the offer, the most recent first;
     * then the sent ones by date of sending, the last first.
     */
    tracked(): TrackedCandidature[] {
      const relances = relancesByCandidature();
      const offers = new Map(
        z
          .array(z.object({ id: z.number(), offer: z.string() }))
          .parse(
            db
              .prepare(
                "SELECT candidatures.id AS id, COALESCE(annonces.posted_at, substr(annonces.created_at, 1, 10)) AS offer FROM candidatures JOIN annonces ON annonces.id = candidatures.annonce_id",
              )
              .all(),
          )
          .map((row) => [row.id, row.offer]),
      );
      const key = (row: TrackedCandidature) =>
        row.sentAt ?? row.offerDate ?? row.createdAt;
      return db
        .prepare(select)
        .all()
        .map(toRow)
        .map((row) => {
          const offerDate = offers.get(row.id);
          return {
            ...row,
            relances: relances.get(row.id) ?? [],
            ...(offerDate ? { offerDate } : {}),
          };
        })
        .toSorted((a, b) => {
          if (Boolean(a.sentAt) !== Boolean(b.sentAt)) return a.sentAt ? 1 : -1;
          return key(b).localeCompare(key(a)) || b.id - a.id;
        });
    },

    /** The declared dates of a Candidature's Relances, in order. */
    relances(candidatureId: number): string[] {
      return relancesByCandidature().get(candidatureId) ?? [];
    },

    /**
     * Moves a Candidature to a status on a declared date (ADR 0006): the status and
     * its date copied in the same transaction as the event. Beyond « à envoyer », its
     * CV must be frozen (or there is none); sent, it gets its date of sending, which
     * going back to « à envoyer » takes away. To « relancée », it is a Relance. The
     * event keeps what it replaces, to undo it.
     */
    setStatus(
      candidatureId: number,
      status: CandidatureStatus,
      declaredAt: string,
    ): ChangeResult {
      if (status === "relancee") return relance(candidatureId, declaredAt);
      return transaction(() => {
        const current = currentOf(candidatureId);
        if (!current)
          return { ok: false as const, refusal: "unknown" as const };
        if (current.status === status) {
          return { ok: false as const, refusal: "same" as const };
        }
        if (status !== "a-envoyer" && current.cvDraft) {
          return { ok: false as const, refusal: "cv-draft" as const };
        }
        const sentAt =
          status === "a-envoyer"
            ? null
            : (current.sentAt ?? (status === "envoyee" ? declaredAt : null));
        db.prepare(
          "UPDATE candidatures SET status = ?, status_at = ?, sent_at = ?, updated_at = ? WHERE id = ?",
        ).run(status, declaredAt, sentAt, now(), candidatureId);
        const eventId = record(
          candidatureId,
          "status",
          { from: current.status, to: status, before: current.before },
          declaredAt,
        );
        return { ok: true as const, eventId };
      });
    },

    /** A Relance, on a declared date: one event each time. */
    relance(candidatureId: number, declaredAt: string): ChangeResult {
      return relance(candidatureId, declaredAt);
    },

    /** The Candidature an event of the Journal belongs to. */
    candidatureOf(eventId: number): number | undefined {
      const row = z
        .object({ candidature_id: z.number() })
        .safeParse(
          db
            .prepare("SELECT candidature_id FROM journal WHERE id = ?")
            .get(eventId),
        );
      return row.success ? row.data.candidature_id : undefined;
    },

    /**
     * Undoes a change of status or a Relance clicked by mistake: only the last event
     * of its Candidature, within `undoDelay` of being recorded. The only deletion the
     * Journal allows (ADR 0006).
     */
    undo(eventId: number, at = new Date()): boolean {
      return transaction(() => {
        const event = z
          .object({
            candidature_id: z.number(),
            type: z.enum(["status", "relance"]),
            data: z.string(),
            recorded_at: z.string(),
          })
          .safeParse(
            db
              .prepare(
                "SELECT candidature_id, type, data, recorded_at FROM journal WHERE id = ?",
              )
              .get(eventId),
          );
        if (!event.success) return false;
        const candidatureId = event.data.candidature_id;
        const last = z
          .object({ id: z.number() })
          .safeParse(
            db
              .prepare(
                "SELECT id FROM journal WHERE candidature_id = ? ORDER BY id DESC LIMIT 1",
              )
              .get(candidatureId),
          );
        const elapsed = at.getTime() - Date.parse(event.data.recorded_at);
        if (!last.success || last.data.id !== eventId || elapsed > undoDelay) {
          return false;
        }
        const before = z
          .object({ before: beforeSchema })
          .safeParse(JSON.parse(event.data.data));
        if (!before.success) return false;
        const { status, statusAt, sentAt } = before.data.before;
        db.prepare(
          "UPDATE candidatures SET status = ?, status_at = ?, sent_at = ?, updated_at = ? WHERE id = ?",
        ).run(status, statusAt, sentAt, now(), candidatureId);
        db.prepare("DELETE FROM journal WHERE id = ?").run(eventId);
        return true;
      });
    },

    /**
     * Changes the CV of a Candidature, or takes it away, while it is « à envoyer » only:
     * once sent, its CV (or its lack of one) is what was sent. Back to « à envoyer »,
     * it changes again.
     */
    changeCv(
      candidatureId: number,
      cvId: number | undefined,
    ): { ok: true } | { ok: false; refusal: CvChangeRefusal } {
      return transaction(() => {
        const current = currentOf(candidatureId);
        if (!current)
          return { ok: false as const, refusal: "unknown" as const };
        if (current.status !== "a-envoyer") {
          return { ok: false as const, refusal: "sent" as const };
        }
        if ((current.cvId ?? undefined) === cvId) {
          return { ok: false as const, refusal: "same" as const };
        }
        if (
          cvId !== undefined &&
          !db.prepare("SELECT 1 FROM cvs WHERE id = ?").get(cvId)
        ) {
          return { ok: false as const, refusal: "cv-unknown" as const };
        }
        db.prepare(
          "UPDATE candidatures SET cv_id = ?, updated_at = ? WHERE id = ?",
        ).run(cvId ?? null, now(), candidatureId);
        record(
          candidatureId,
          "cv-changed",
          { from: current.cvId, to: cvId ?? null },
          parisToday(),
        );
        return { ok: true as const };
      });
    },

    /** Replaces the free notes of a Candidature (contacts, exchanges, impressions). */
    saveNotes(candidatureId: number, notes: string): boolean {
      const changed = db
        .prepare(
          "UPDATE candidatures SET notes = ?, updated_at = ? WHERE id = ?",
        )
        .run(notes, now(), candidatureId).changes;
      return Number(changed) > 0;
    },

    /** Replaces the Précisions of a Candidature, what its letter and message draw on. */
    savePrecisions(candidatureId: number, precisions: string): boolean {
      const changed = db
        .prepare(
          "UPDATE candidatures SET precisions = ?, updated_at = ? WHERE id = ?",
        )
        .run(precisions, now(), candidatureId).changes;
      return Number(changed) > 0;
    },

    /** Says whether the Annonce of a Candidature is published by an Intermédiaire. */
    saveViaIntermediary(candidatureId: number, via: boolean): boolean {
      const changed = db
        .prepare(
          "UPDATE candidatures SET via_intermediary = ?, updated_at = ? WHERE id = ? AND via_intermediary <> ?",
        )
        .run(via ? 1 : 0, now(), candidatureId, via ? 1 : 0).changes;
      return Number(changed) > 0;
    },

    /**
     * Deletes a Candidature, its letter and message, and its lines of the Journal (they only tell its story);
     * its Annonce, « retenue », is to be dealt with again.
     */
    remove(candidatureId: number): boolean {
      return transaction(() => {
        const row = z
          .object({ annonce_id: z.number().nullable() })
          .safeParse(
            db
              .prepare("SELECT annonce_id FROM candidatures WHERE id = ?")
              .get(candidatureId),
          );
        if (!row.success) return false;
        db.prepare("DELETE FROM journal WHERE candidature_id = ?").run(
          candidatureId,
        );
        db.prepare(
          "DELETE FROM candidature_texts WHERE candidature_id = ?",
        ).run(candidatureId);
        db.prepare("DELETE FROM candidatures WHERE id = ?").run(candidatureId);
        if (row.data.annonce_id !== null) {
          db.prepare(
            "UPDATE annonces SET status = 'a-traiter', status_at = ? WHERE id = ? AND status = 'retenue'",
          ).run(now(), row.data.annonce_id);
        }
        return true;
      });
    },

    /**
     * The last thing that happened to each Candidature (the last event of its Journal):
     * the « Dernière action » of the table (2026-11-01).
     */
    lastEvents(): Map<number, LastEvent> {
      const rows = z
        .array(
          z.object({
            candidature_id: z.number(),
            type: z.string(),
            data: z.string(),
            declared_at: z.string(),
          }),
        )
        .parse(
          db
            .prepare(
              "SELECT candidature_id, type, data, declared_at FROM journal WHERE id IN (SELECT MAX(id) FROM journal WHERE candidature_id IS NOT NULL GROUP BY candidature_id)",
            )
            .all(),
        );
      return new Map(
        rows.map((row) => {
          const to = z
            .object({ to: z.string() })
            .safeParse(JSON.parse(row.data));
          return [
            row.candidature_id,
            {
              type: row.type,
              ...(to.success ? { to: to.data.to } : {}),
              declaredAt: row.declared_at.slice(0, 10),
            },
          ];
        }),
      );
    },

    /** The dated events of every Candidature, for the statistics (ticket 10). */
    statsEvents(): StatsEvent[] {
      return z
        .array(
          z.object({
            candidature_id: z.number(),
            candidature_type: z.enum(candidatureTypes),
            type: z.string(),
            data: z.string(),
            declared_at: z.string(),
          }),
        )
        .parse(
          db
            .prepare(
              "SELECT journal.candidature_id, candidatures.type AS candidature_type, journal.type, journal.data, journal.declared_at FROM journal JOIN candidatures ON candidatures.id = journal.candidature_id ORDER BY journal.id",
            )
            .all(),
        )
        .map((event) => {
          const to = z
            .object({ to: z.string() })
            .safeParse(JSON.parse(event.data));
          return {
            candidatureId: event.candidature_id,
            candidatureType: event.candidature_type,
            type: event.type,
            ...(to.success ? { to: to.data.to } : {}),
            declaredAt: event.declared_at.slice(0, 10),
          };
        });
    },
  };
}

export type CandidatureStore = ReturnType<typeof openCandidatureStore>;

/** The Candidatures of the site's database (the same connection as the Corpus). */
export function candidatureStore(): CandidatureStore {
  return openCandidatureStore(corpusStore().connection());
}
