import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { type Annonce, annonceSchema } from "../generator/cv.ts";
import {
  foldName,
  hostOf,
  type Plateforme,
  plateformeOf,
} from "../generator/plateforme.ts";
import { isReasoned, manualMoves } from "./annonce-moves.ts";
import { corpusStore } from "./store.ts";

/**
 * Where an Annonce stands (ADR 0009): to be dealt with, answered (it has its
 * Candidature) or set aside for now; not kept or expired, for good.
 */
export const annonceStatuses = [
  "a-traiter",
  "retenue",
  "ecartee",
  "non-retenue",
  "expiree",
] as const;

export type AnnonceStatus = (typeof annonceStatuses)[number];

/** The statuses an Annonce no longer leaves. */
export const deadStatuses: readonly AnnonceStatus[] = [
  "non-retenue",
  "expiree",
];

export const annonceStatusLabels: Record<AnnonceStatus, string> = {
  "a-traiter": "à traiter",
  retenue: "retenue",
  ecartee: "écartée",
  "non-retenue": "non retenue",
  expiree: "expirée",
};

/** An Annonce as saved, with where it stands, the CV written for it and its Candidature. */
export type AnnonceRow = {
  id: number;
  annonce: Annonce;
  status: AnnonceStatus;
  statusAt: string;
  /** Its Motif: why it was set aside or not kept, if Alexandra noted it. */
  statusReason?: string;
  createdAt: string;
  cvs: { id: number; name: string }[];
  /** The Candidature answering it (one at most): then it is « retenue ». */
  candidatureId?: number;
  /**
   * Whether it has a text: not an Annonce imported from a CSV (ticket 11), whose
   * text is empty until Alexandra gives it one (ADR 0015).
   */
  archived: boolean;
};

/**
 * What can be corrected of an Annonce once saved. Its text too (ADR 0015): left out,
 * it stays as it is.
 */
export type AnnonceChanges = Pick<
  Annonce,
  "title" | "company" | "url" | "plateforme" | "postedAt" | "deadline"
> &
  Partial<Pick<Annonce, "text">>;

const rowSchema = z.object({
  id: z.number(),
  text: z.string(),
  url: z.string().nullable(),
  plateforme: z.string().nullable(),
  plateforme_id: z.number().nullable(),
  extraction: z.string(),
  company: z.string().nullable(),
  title: z.string(),
  keywords: z.string(),
  posted_at: z.string().nullable(),
  deadline: z.string().nullable(),
  status: z.enum(annonceStatuses),
  status_at: z.string(),
  status_reason: z.string().nullable(),
  created_at: z.string(),
  candidature_id: z.number().nullable(),
  archived: z.number(),
});

const select = `
  SELECT annonces.*, plateformes.name AS plateforme,
    (SELECT id FROM candidatures WHERE candidatures.annonce_id = annonces.id) AS candidature_id
  FROM annonces
  LEFT JOIN plateformes ON plateformes.id = annonces.plateforme_id`;

const plateformeRows = z.array(
  z.object({ id: z.number(), name: z.string(), domains: z.string() }),
);

const cvRows = z.array(
  z.object({ id: z.number(), name: z.string(), annonce_id: z.number() }),
);

/**
 * A link as compared for duplicates: without its anchor, its final slash or the case
 * of its host. `undefined` for what is not a web address.
 */
export function linkKey(link: string): string | undefined {
  try {
    const url = new URL(link.trim());
    url.hash = "";
    return url.href.replace(/\/$/, "");
  } catch {
    return undefined;
  }
}

/** The Annonces and their Plateformes, in the database of the Corpus. */
export function openAnnonceStore(db: DatabaseSync) {
  const now = () => new Date().toISOString();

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

  function toRow(
    raw: unknown,
    cvs: Map<number, { id: number; name: string }[]>,
  ): AnnonceRow {
    const row = rowSchema.parse(raw);
    // An Annonce imported from a CSV has no text: the rest of it is checked as usual.
    const schema =
      row.archived === 1
        ? annonceSchema
        : annonceSchema.extend({ text: z.string() });
    return {
      id: row.id,
      archived: row.archived === 1,
      annonce: schema.parse({
        text: row.text,
        ...(row.url ? { url: row.url } : {}),
        ...(row.plateforme ? { plateforme: row.plateforme } : {}),
        extraction: row.extraction,
        title: row.title,
        ...(row.company ? { company: row.company } : {}),
        keywords: JSON.parse(row.keywords),
        ...(row.posted_at ? { postedAt: row.posted_at } : {}),
        ...(row.deadline ? { deadline: row.deadline } : {}),
      }),
      status: row.status,
      statusAt: row.status_at,
      ...(row.status_reason ? { statusReason: row.status_reason } : {}),
      createdAt: row.created_at,
      cvs: cvs.get(row.id) ?? [],
      ...(row.candidature_id !== null
        ? { candidatureId: row.candidature_id }
        : {}),
    };
  }

  /** The CV of each Annonce, the oldest first. */
  function cvsByAnnonce() {
    const byAnnonce = new Map<number, { id: number; name: string }[]>();
    for (const cv of cvRows.parse(
      db
        .prepare(
          "SELECT id, name, annonce_id FROM cvs WHERE annonce_id IS NOT NULL ORDER BY id",
        )
        .all(),
    )) {
      byAnnonce.set(cv.annonce_id, [
        ...(byAnnonce.get(cv.annonce_id) ?? []),
        { id: cv.id, name: cv.name },
      ]);
    }
    return byAnnonce;
  }

  /** Every Annonce, the last added first. */
  function list(): AnnonceRow[] {
    const cvs = cvsByAnnonce();
    return db
      .prepare(`${select} ORDER BY annonces.created_at DESC, annonces.id DESC`)
      .all()
      .map((row) => toRow(row, cvs));
  }

  return {
    plateformes,

    /** A new Annonce, to be dealt with. */
    insert(annonce: Annonce): number {
      const at = now();
      return Number(
        db
          .prepare(
            "INSERT INTO annonces (text, url, plateforme_id, extraction, company, title, keywords, posted_at, deadline, status, status_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'a-traiter', ?, ?)",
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
            annonce.deadline ?? null,
            at,
            at,
          ).lastInsertRowid,
      );
    },

    list,

    get(id: number): AnnonceRow | undefined {
      const row = db.prepare(`${select} WHERE annonces.id = ?`).get(id);
      return row ? toRow(row, cvsByAnnonce()) : undefined;
    },

    /** The Annonce saved with the same link, if any: never saved twice. */
    withLink(url: string): AnnonceRow | undefined {
      const key = linkKey(url);
      return key === undefined
        ? undefined
        : list().find(
            (row) => row.annonce.url && linkKey(row.annonce.url) === key,
          );
    },

    /**
     * The other Annonces of the same job at the same company: on the same Plateforme
     * (or neither has one), a likely duplicate; on another one, the same offer seen
     * elsewhere, to answer there too (ADR 0009).
     */
    similar(
      annonce: Pick<Annonce, "title" | "company" | "plateforme">,
      except?: number,
    ): { samePlateforme: AnnonceRow[]; otherPlateforme: AnnonceRow[] } {
      const company = annonce.company ? foldName(annonce.company) : "";
      const same = list().filter(
        (row) =>
          row.id !== except &&
          company !== "" &&
          foldName(row.annonce.company ?? "") === company &&
          foldName(row.annonce.title) === foldName(annonce.title),
      );
      const plateforme = foldName(annonce.plateforme ?? "");
      const onSame = (row: AnnonceRow) =>
        foldName(row.annonce.plateforme ?? "") === plateforme;
      return {
        samePlateforme: same.filter(onSame),
        otherPlateforme: same.filter((row) => !onSame(row)),
      };
    },

    /**
     * Corrects what was detected or typed. A new text replaces the old one, which is
     * not kept (ADR 0015): its keywords are dropped, to be found again in the new text
     * when a CV is written, and an Annonce imported from a CSV becomes a pasted one.
     * The same text with other line breaks (`\r\n`, as a browser sends them) is not a
     * new text.
     */
    update(id: number, changes: AnnonceChanges): boolean {
      if (changes.text !== undefined) {
        db.prepare(
          "UPDATE annonces SET text = ?, keywords = '[]', archived = 1, extraction = CASE archived WHEN 1 THEN extraction ELSE 'pasted' END WHERE id = ? AND replace(text, char(13) || char(10), char(10)) <> ?",
        ).run(changes.text, id, changes.text.replaceAll("\r\n", "\n"));
      }
      const changed = db
        .prepare(
          "UPDATE annonces SET title = ?, company = ?, url = ?, plateforme_id = ?, posted_at = ?, deadline = ? WHERE id = ?",
        )
        .run(
          changes.title,
          changes.company ?? null,
          changes.url ?? null,
          changes.plateforme
            ? plateformeFor(changes.plateforme, changes.url)
            : null,
          changes.postedAt ?? null,
          changes.deadline ?? null,
          id,
        ).changes;
      return Number(changed) > 0;
    },

    /**
     * Moves an Annonce to a status by hand, if allowed from where it stands
     * (`manualMoves`); `false` otherwise, and nothing changes. Its Motif is the one
     * given, for a status that takes one; the Motif of the status it leaves is gone.
     */
    setStatus(id: number, status: AnnonceStatus, reason?: string): boolean {
      const current = z
        .object({ status: z.enum(annonceStatuses) })
        .safeParse(
          db.prepare("SELECT status FROM annonces WHERE id = ?").get(id),
        );
      if (
        !current.success ||
        !manualMoves[current.data.status].includes(status)
      ) {
        return false;
      }
      // Still where it stood: a change made meanwhile wins.
      const changed = db
        .prepare(
          "UPDATE annonces SET status = ?, status_at = ?, status_reason = ? WHERE id = ? AND status = ?",
        )
        .run(
          status,
          now(),
          (isReasoned(status) ? reason?.trim() : undefined) || null,
          id,
          current.data.status,
        ).changes;
      return Number(changed) > 0;
    },

    /**
     * Notes, corrects or removes (left out) the Motif of an Annonce set aside or not
     * kept, without touching the date of its status; `false` for any other Annonce.
     */
    setStatusReason(id: number, reason?: string): boolean {
      const changed = db
        .prepare(
          "UPDATE annonces SET status_reason = ? WHERE id = ? AND status IN ('ecartee', 'non-retenue')",
        )
        .run(reason?.trim() || null, id).changes;
      return Number(changed) > 0;
    },

    /**
     * Deletes an Annonce no CV and no Candidature refer to; `false` if one does (or
     * it is gone), and nothing changes. The Recherches that found it forget it; its
     * offer stays seen, so that it does not come back.
     */
    remove(id: number): boolean {
      db.exec("BEGIN IMMEDIATE");
      try {
        db.prepare("DELETE FROM annonce_searches WHERE annonce_id = ?").run(id);
        db.prepare(
          "UPDATE seen_offers SET annonce_id = NULL WHERE annonce_id = ?",
        ).run(id);
        const changed = db
          .prepare(
            "DELETE FROM annonces WHERE id = ? AND NOT EXISTS (SELECT 1 FROM cvs WHERE cvs.annonce_id = annonces.id) AND NOT EXISTS (SELECT 1 FROM candidatures WHERE candidatures.annonce_id = annonces.id)",
          )
          .run(id).changes;
        db.exec(Number(changed) > 0 ? "COMMIT" : "ROLLBACK");
        return Number(changed) > 0;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

export type AnnonceStore = ReturnType<typeof openAnnonceStore>;

/** The Annonces of the site's database (the same connection as the Corpus). */
export function annonceStore(): AnnonceStore {
  return openAnnonceStore(corpusStore().connection());
}
