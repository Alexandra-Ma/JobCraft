import type { DatabaseSync } from "node:sqlite";
import { foldName } from "../generator/plateforme.ts";
import { linkKey, openAnnonceStore } from "./annonce-store.ts";
import {
  type CandidatureStatus,
  type CandidatureType,
  candidatureStatuses,
  candidatureStatusLabels,
  candidatureTypeLabels,
  candidatureTypes,
  openCandidatureStore,
} from "./candidature-store.ts";

/** The columns of the CSV, in the order of the template, with their French headings. */
export const csvColumns = [
  { key: "type", label: "Type" },
  { key: "recipient", label: "Destinataire" },
  { key: "title", label: "Poste" },
  { key: "url", label: "Lien" },
  { key: "plateforme", label: "Plateforme" },
  { key: "offerDate", label: "Date de l'offre" },
  { key: "sentAt", label: "Date d'envoi" },
  { key: "status", label: "Statut" },
  { key: "statusAt", label: "Date du statut" },
  { key: "notes", label: "Notes" },
] as const;

type ColumnKey = (typeof csvColumns)[number]["key"];

/** The largest CSV imported: well under the 1 Mo a Server Action receives. */
export const maxCsvBytes = 512 * 1024;

/** The template to fill: the headings only, separated by « ; » as Excel does in French. */
export function csvTemplate(): string {
  return `${csvColumns.map((column) => column.label).join(";")}\r\n`;
}

/**
 * The cells of a CSV: « ; » or « , » (whichever the heading line uses most), quotes
 * around a cell holding a separator, a quote (doubled) or a line break; a BOM ignored.
 */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const count = (character: string) => firstLine.split(character).length - 1;
  const separator = count(";") >= count(",") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell === "") {
      quoted = true;
    } else if (character === separator) {
      row.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** A date of the file, `AAAA-MM-JJ` or `JJ/MM/AAAA`, as `AAAA-MM-JJ`; `undefined` if not a day. */
export function parseDay(value: string): string | undefined {
  const trimmed = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const french = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  const [year, month, day] = iso
    ? [iso[1], iso[2], iso[3]]
    : french
      ? [french[3], french[2]?.padStart(2, "0"), french[1]?.padStart(2, "0")]
      : [];
  if (!year || !month || !day) return undefined;
  const date = `${year}-${month}-${day}`;
  const parsed = new Date(`${date}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
    ? date
    : undefined;
}

/** What a word of the file names, case and accents ignored: a label or a code. */
function matching<Value extends string>(
  values: readonly Value[],
  labels: Record<Value, string>,
  word: string,
  aliases: Record<string, Value> = {},
): Value | undefined {
  const folded = foldName(word);
  return (
    values.find(
      (value) =>
        foldName(value) === folded || foldName(labels[value]) === folded,
    ) ?? aliases[folded]
  );
}

const typeAliases: Record<string, CandidatureType> = {
  "reponse a une annonce": "annonce",
  offre: "annonce",
  spontanee: "spontanee",
};

/** A line of the file, checked: what will be created. */
export type ImportRow = {
  line: number;
  type: CandidatureType;
  recipient?: string;
  title?: string;
  url?: string;
  plateforme?: string;
  offerDate?: string;
  sentAt?: string;
  status: CandidatureStatus;
  statusAt: string;
  notes: string;
  /** An Annonce already saved with the same link, answered by this line. */
  annonceId?: number;
};

/** A line refused, and why: the import waits until there is none. */
export type ImportError = { line: number; field: string; message: string };

/** What the file holds, before anything is written. */
export type ImportPreview = {
  rows: ImportRow[];
  errors: ImportError[];
  /** Lines already in the Backoffice or earlier in the file: told, then skipped. */
  duplicates: { line: number; label: string }[];
};

/** How a line names its Candidature, in the preview. */
export function importLabel(
  row: Pick<ImportRow, "title" | "recipient" | "type">,
): string {
  return (
    [row.title, row.recipient].filter(Boolean).join(" · ") ||
    candidatureTypeLabels[row.type]
  );
}

const duplicateKey = (recipient?: string, title?: string, sentAt?: string) =>
  [foldName(recipient ?? ""), foldName(title ?? ""), sentAt ?? ""].join("|");

/**
 * Reads and checks a CSV of Candidatures (ticket 11), without writing anything: the
 * lines to create, the errors line by line (lines counted from the heading, 1), and
 * the duplicates (same recipient, job and date of sending) to skip.
 */
export function previewImport(
  db: DatabaseSync,
  text: string,
  today: string,
): ImportPreview {
  const [heading = [], ...lines] = parseCsv(text);
  const errors: ImportError[] = [];
  const columns = heading.map((label) =>
    csvColumns.find((column) => foldName(column.label) === foldName(label)),
  );
  heading.forEach((label, index) => {
    if (!columns[index] && label.trim() !== "") {
      errors.push({
        line: 1,
        field: label,
        message: "Colonne inconnue : voir le modèle.",
      });
    }
  });
  for (const required of ["type", "status"] as const) {
    if (!columns.some((column) => column?.key === required)) {
      const label = csvColumns.find((column) => column.key === required)?.label;
      errors.push({
        line: 1,
        field: label ?? required,
        message: "Colonne obligatoire absente : voir le modèle.",
      });
    }
  }
  if (errors.length > 0) return { rows: [], errors, duplicates: [] };

  const annonces = openAnnonceStore(db);
  const known = new Set(
    openCandidatureStore(db)
      .list()
      .map((row) => duplicateKey(row.recipient, row.title, row.sentAt)),
  );
  const links = new Map<string, number>();
  const rows: ImportRow[] = [];
  const duplicates: ImportPreview["duplicates"] = [];

  lines.forEach((cells, index) => {
    const line = index + 2;
    if (cells.every((cell) => cell.trim() === "")) return;
    const cell = (key: ColumnKey) =>
      (cells[columns.findIndex((column) => column?.key === key)] ?? "").trim();
    const refuse = (key: ColumnKey, message: string) => {
      const label = csvColumns.find((column) => column.key === key)?.label;
      errors.push({ line, field: label ?? key, message });
    };
    const before = errors.length;

    const type = matching(
      candidatureTypes,
      candidatureTypeLabels,
      cell("type"),
      typeAliases,
    );
    if (!type) {
      refuse("type", "Annonce, Spontanée ou Transmission.");
    }
    const status = matching(
      candidatureStatuses,
      candidatureStatusLabels,
      cell("status"),
    );
    if (!status) {
      refuse(
        "status",
        "À envoyer, envoyée, relancée, entretien, refusée, offre ou abandonnée.",
      );
    }
    const day = (key: ColumnKey) => {
      const value = cell(key);
      if (value === "") return undefined;
      const parsed = parseDay(value);
      if (!parsed) refuse(key, "Une date au format AAAA-MM-JJ ou JJ/MM/AAAA.");
      return parsed;
    };
    const offerDate = day("offerDate");
    const sentAt = day("sentAt");
    const statusDay = day("statusAt");
    const recipient = cell("recipient");
    const title = cell("title");
    const url = cell("url");
    // An Annonce already saved with this link has its own job.
    const linked =
      type === "annonce" && url !== "" ? annonces.withLink(url) : undefined;
    if (type === "annonce" && title === "" && !linked) {
      refuse("title", "Le poste d'une réponse à une Annonce est obligatoire.");
    }
    if (type && type !== "annonce" && recipient === "") {
      refuse("recipient", "Le destinataire est obligatoire.");
    }
    if (url !== "" && linkKey(url) === undefined) {
      refuse("url", "Ce lien n'est pas une adresse web.");
    }
    if (status && status !== "a-envoyer" && !sentAt && cell("sentAt") === "") {
      refuse("sentAt", "Une Candidature envoyée a sa date d'envoi.");
    }
    if (status === "a-envoyer" && cell("sentAt") !== "") {
      refuse("sentAt", "Une Candidature à envoyer n'a pas de date d'envoi.");
    }
    if (
      status &&
      status !== "a-envoyer" &&
      status !== "envoyee" &&
      !statusDay &&
      cell("statusAt") === ""
    ) {
      refuse("statusAt", "La date du statut est obligatoire après l'envoi.");
    }
    if (sentAt && statusDay && statusDay < sentAt) {
      refuse("statusAt", "La date du statut précède la date d'envoi.");
    }

    let annonceId: number | undefined;
    if (type === "annonce" && url !== "" && linkKey(url) !== undefined) {
      const key = linkKey(url) ?? url;
      const earlier = links.get(key);
      const saved = linked;
      if (earlier !== undefined) {
        refuse("url", `Ce lien est déjà celui de la ligne ${earlier}.`);
      } else if (saved?.candidatureId !== undefined) {
        refuse("url", "L'Annonce de ce lien a déjà sa Candidature.");
      } else if (
        saved &&
        (saved.status === "non-retenue" || saved.status === "expiree")
      ) {
        refuse("url", "L'Annonce de ce lien est non retenue ou expirée.");
      }
      links.set(key, line);
      annonceId = saved?.id;
    }
    if (errors.length > before || !type || !status) return;

    // The job and company of an Annonce already saved are its own.
    const saved = annonceId === undefined ? undefined : annonces.get(annonceId);
    const row: ImportRow = {
      line,
      type,
      ...(saved?.annonce.company
        ? { recipient: saved.annonce.company }
        : recipient
          ? { recipient }
          : {}),
      ...(saved ? { title: saved.annonce.title } : title ? { title } : {}),
      ...(url ? { url } : {}),
      ...(cell("plateforme") ? { plateforme: cell("plateforme") } : {}),
      ...(offerDate ? { offerDate } : {}),
      ...(sentAt ? { sentAt } : {}),
      status,
      statusAt:
        statusDay ?? (status === "a-envoyer" ? today : (sentAt ?? today)),
      notes: cell("notes"),
      ...(annonceId === undefined ? {} : { annonceId }),
    };
    const key = duplicateKey(row.recipient, row.title, row.sentAt);
    if (known.has(key)) {
      duplicates.push({ line, label: importLabel(row) });
      return;
    }
    known.add(key);
    rows.push(row);
  });
  return { rows, errors, duplicates };
}

/**
 * Imports a CSV of Candidatures, all or nothing (one transaction), once it has no
 * error left. Each line: its Annonce (created « retenue » with what the file gives,
 * its text not archived, or the one its link names), its Candidature, then its
 * Journal: « importée », then its statuses dated from the file, so that the past
 * statistics stay right.
 */
export function runImport(
  db: DatabaseSync,
  text: string,
  today: string,
): { ok: true; count: number } | { ok: false; preview: ImportPreview } {
  db.exec("BEGIN IMMEDIATE");
  try {
    const preview = previewImport(db, text, today);
    if (preview.errors.length > 0) {
      db.exec("ROLLBACK");
      return { ok: false, preview };
    }
    const annonces = openAnnonceStore(db);
    const now = new Date().toISOString();
    const record = (
      candidatureId: number,
      type: string,
      data: Record<string, unknown>,
      declaredAt: string,
    ) =>
      db
        .prepare(
          "INSERT INTO journal (candidature_id, type, data, declared_at, recorded_at) VALUES (?, ?, ?, ?, ?)",
        )
        .run(candidatureId, type, JSON.stringify(data), declaredAt, now);

    for (const row of preview.rows) {
      let annonceId = row.annonceId ?? null;
      if (row.type === "annonce" && annonceId === null) {
        annonceId = annonces.insert({
          text: "",
          ...(row.url ? { url: row.url } : {}),
          ...(row.plateforme ? { plateforme: row.plateforme } : {}),
          extraction: "pasted",
          title: row.title ?? "",
          ...(row.recipient ? { company: row.recipient } : {}),
          keywords: [],
          ...(row.offerDate ? { postedAt: row.offerDate } : {}),
        });
        db.prepare("UPDATE annonces SET archived = 0 WHERE id = ?").run(
          annonceId,
        );
      }
      if (annonceId !== null) {
        db.prepare(
          "UPDATE annonces SET status = 'retenue', status_at = ? WHERE id = ?",
        ).run(now, annonceId);
      }
      const id = Number(
        db
          .prepare(
            "INSERT INTO candidatures (type, annonce_id, recipient, title, status, status_at, sent_at, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          )
          .run(
            row.type,
            annonceId,
            annonceId === null ? (row.recipient ?? null) : null,
            annonceId === null ? (row.title ?? null) : null,
            row.status,
            row.statusAt,
            row.sentAt ?? null,
            row.notes,
            now,
            now,
          ).lastInsertRowid,
      );
      record(id, "imported", { type: row.type }, today);
      if (row.status === "a-envoyer") {
        record(id, "status", { from: null, to: "a-envoyer" }, row.statusAt);
        continue;
      }
      const sentAt = row.sentAt ?? row.statusAt;
      record(id, "status", { from: null, to: "envoyee" }, sentAt);
      if (row.status === "relancee") {
        record(id, "relance", { from: "envoyee" }, row.statusAt);
      } else if (row.status !== "envoyee") {
        record(id, "status", { from: "envoyee", to: row.status }, row.statusAt);
      }
    }
    db.exec("COMMIT");
    return { ok: true, count: preview.rows.length };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
