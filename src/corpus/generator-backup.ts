import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import {
  cibleSchema,
  extractions,
  generatedCvSchema,
  reportSchema,
} from "../generator/cv.ts";
import { offerContracts, workModes } from "../search/criteria.ts";
import { annonceStatuses } from "./annonce-store.ts";
import { candidatureStatuses, candidatureTypes } from "./candidature-store.ts";
import { coverTextKinds } from "./cover-text-kinds.ts";
import { coverTextGenerations } from "./cover-text-store.ts";
import { launchesByDay } from "./search-launch-days.ts";
import { launchTriggers, seenOutcomes } from "./search-run-store.ts";

/**
 * The tables of the CV generator, in the order they are loaded back (a row only refers
 * to rows before it). Each row keeps the names of its columns and its identifiers: the
 * files of a frozen CV are named after its identifier. The columns holding JSON are
 * text in the database, the value itself in the export.
 */
const tables = {
  plateformes: z.object({
    id: z.number(),
    name: z.string(),
    domains: z.array(z.string()),
    created_at: z.string(),
  }),
  annonces: z
    .object({
      id: z.number(),
      text: z.string(),
      url: z.string().nullable(),
      plateforme_id: z.number().nullable(),
      extraction: z.enum(extractions),
      company: z.string().nullable(),
      title: z.string(),
      keywords: z.array(z.string()),
      posted_at: z.string().nullable(),
      // An export from before the Date limite has none.
      deadline: z.string().nullable().default(null),
      // An export from before the Annonce had a status: to be dealt with since it was added.
      status: z.enum(annonceStatuses).default("a-traiter"),
      // An export from before the CSV import: every text was archived.
      archived: z.number().default(1),
      status_at: z.string().optional(),
      // An export from before the Motif has none.
      status_reason: z.string().nullable().default(null),
      created_at: z.string(),
    })
    .transform(({ status_at, ...row }) => ({
      ...row,
      status_at: status_at ?? row.created_at,
    })),
  cibles: z.object({
    id: z.number(),
    data: cibleSchema,
    created_at: z.string(),
  }),
  cvs: z.object({
    id: z.number(),
    name: z.string(),
    origin: z.enum(["generated", "imported"]),
    annonce_id: z.number().nullable(),
    cible_id: z.number().nullable(),
    status: z.enum(["draft", "frozen"]),
    generation: z.enum(["running", "done", "failed", "cancelled"]),
    step: z.string().nullable(),
    content: generatedCvSchema.nullable(),
    report: reportSchema.nullable(),
    model: z.string().nullable(),
    input_tokens: z.number().nullable(),
    output_tokens: z.number().nullable(),
    pdf_file: z.string().nullable(),
    docx_file: z.string().nullable(),
    frozen_at: z.string().nullable(),
    copied_from: z.number().nullable(),
    created_at: z.string(),
    updated_at: z.string(),
  }),
  candidatures: z.object({
    id: z.number(),
    type: z.enum(candidatureTypes),
    annonce_id: z.number().nullable(),
    recipient: z.string().nullable(),
    title: z.string().nullable(),
    status: z.enum(candidatureStatuses),
    status_at: z.string(),
    sent_at: z.string().nullable(),
    cv_id: z.number().nullable(),
    notes: z.string(),
    // Absent from the exports made before the Précisions existed.
    precisions: z.string().default(""),
    // Absent from the exports made before a Candidature could go through an Intermédiaire.
    via_intermediary: z.number().default(0),
    created_at: z.string(),
    updated_at: z.string(),
  }),
  // The letters and messages of the Candidatures, as written then edited.
  candidature_texts: z.object({
    candidature_id: z.number(),
    kind: z.enum(coverTextKinds),
    text: z.string(),
    generation: z.enum(coverTextGenerations),
    error: z.string().nullable(),
    report: z.unknown(),
    model: z.string().nullable(),
    input_tokens: z.number(),
    output_tokens: z.number(),
    version: z.number(),
    edited: z.number(),
    file: z.string().nullable(),
    created_at: z.string(),
    updated_at: z.string(),
  }),
  journal: z.object({
    id: z.number(),
    cv_id: z.number().nullable(),
    // An export from before the Candidatures: every event was a CV's.
    candidature_id: z.number().nullable().default(null),
    type: z.string(),
    data: z.record(z.string(), z.unknown()),
    declared_at: z.string(),
    recorded_at: z.string(),
  }),
  // The Réglages (ticket 09): each value as it was saved, checked when read.
  reglages: z.object({
    key: z.string(),
    value: z.unknown(),
    updated_at: z.string(),
  }),
  // The Recherches (automatic search): their criteria as saved, checked when read.
  searches: z.object({
    id: z.number(),
    name: z.string(),
    criteria: z.unknown(),
    paused: z.number(),
    archived_at: z.string().nullable(),
    created_at: z.string(),
    updated_at: z.string(),
  }),
  search_plateformes: z.object({
    search_id: z.number(),
    plateforme_id: z.number(),
  }),
  annonce_searches: z.object({
    annonce_id: z.number(),
    search_id: z.number(),
  }),
  // What the daily search remembers: the Offres vues, and its runs.
  seen_offers: z.object({
    plateforme_id: z.number(),
    external_id: z.string(),
    url: z.string(),
    first_seen_at: z.string(),
    outcome: z.enum(seenOutcomes),
    annonce_id: z.number().nullable(),
  }),
  search_seen: z.object({
    search_id: z.number(),
    plateforme_id: z.number(),
    external_id: z.string(),
  }),
  // What each offer says of its ways of working and contracts (ADR 0013).
  offer_readings: z.object({
    plateforme_id: z.number(),
    external_id: z.string(),
    work_modes: z.array(z.enum(workModes)),
    contracts: z.array(z.enum(offerContracts)),
    read_at: z.string(),
  }),
  // The Recherches (ADR 0011), then the runs each one did.
  search_launches: z.object({
    id: z.number(),
    started_at: z.string(),
    finished_at: z.string().nullable(),
    trigger: z.enum(launchTriggers),
  }),
  search_runs: z.object({
    id: z.number(),
    launch_id: z.number(),
    started_at: z.string(),
    finished_at: z.string(),
    search_id: z.number(),
    plateforme_id: z.number(),
    seen: z.number(),
    created: z.number(),
    rejected: z.number(),
    error: z.string().nullable(),
    // An export from before the readings of the offers (ADR 0013): no cost.
    model: z.string().nullable().default(null),
    input_tokens: z.number().default(0),
    output_tokens: z.number().default(0),
  }),
};

type Table = keyof typeof tables;

const jsonColumns: Record<Table, string[]> = {
  plateformes: ["domains"],
  annonces: ["keywords"],
  cibles: ["data"],
  cvs: ["content", "report"],
  candidatures: [],
  candidature_texts: ["report"],
  journal: ["data"],
  reglages: ["value"],
  searches: ["criteria"],
  search_plateformes: [],
  annonce_searches: [],
  seen_offers: [],
  search_seen: [],
  offer_readings: ["work_modes", "contracts"],
  search_launches: [],
  search_runs: [],
};

const tableNames: Table[] = [
  "plateformes",
  "annonces",
  "cibles",
  "cvs",
  "candidatures",
  "candidature_texts",
  "journal",
  "reglages",
  "searches",
  "search_plateformes",
  "annonce_searches",
  "seen_offers",
  "search_seen",
  "offer_readings",
  "search_launches",
  "search_runs",
];

/**
 * What the generator and the tracking hold: Plateformes, Annonces, Cibles, CV,
 * Candidatures with their letters and messages, Journal, Réglages and Recherches.
 */
export const generatorDumpSchema = z
  .object({
    plateformes: z.array(tables.plateformes),
    annonces: z.array(tables.annonces),
    cibles: z.array(tables.cibles),
    cvs: z.array(tables.cvs),
    // An export from before the Candidatures has none.
    candidatures: z.array(tables.candidatures).default([]),
    // An export from before the letters and messages has none.
    candidature_texts: z.array(tables.candidature_texts).default([]),
    journal: z.array(tables.journal),
    // An export from before the Réglages: their defaults.
    reglages: z.array(tables.reglages).default([]),
    // An export from before the Recherches has none.
    searches: z.array(tables.searches).default([]),
    search_plateformes: z.array(tables.search_plateformes).default([]),
    annonce_searches: z.array(tables.annonce_searches).default([]),
    seen_offers: z.array(tables.seen_offers).default([]),
    search_seen: z.array(tables.search_seen).default([]),
    // An export from before the readings of the offers has none: they are read again.
    offer_readings: z.array(tables.offer_readings).default([]),
    // An export from before the Recherches were recorded: one Recherche « job » per day.
    search_launches: z.array(tables.search_launches).optional(),
    search_runs: z
      .array(tables.search_runs.extend({ launch_id: z.number().optional() }))
      .default([]),
  })
  .transform(withLaunches);

/**
 * The runs of an export from before the Recherches were recorded, gathered into one
 * Recherche « job » per day in Paris, as the migration did.
 */
function withLaunches<
  Dump extends {
    search_launches?: z.infer<typeof tables.search_launches>[];
    search_runs: (Omit<z.infer<typeof tables.search_runs>, "launch_id"> & {
      launch_id?: number;
    })[];
  },
>(dump: Dump) {
  const { search_launches, search_runs, ...rest } = dump;
  if (search_launches) {
    return {
      ...rest,
      search_launches,
      search_runs: search_runs.flatMap((run) =>
        run.launch_id === undefined
          ? []
          : [{ ...run, launch_id: run.launch_id }],
      ),
    };
  }
  const days = launchesByDay(search_runs);
  const launchOf = new Map(
    days.flatMap((day, index) => day.runIds.map((id) => [id, index + 1])),
  );
  return {
    ...rest,
    search_launches: days.map((day, index) => ({
      id: index + 1,
      started_at: day.started_at,
      finished_at: day.finished_at,
      trigger: "job" as const,
    })),
    search_runs: search_runs.flatMap((run) => {
      const launch_id = launchOf.get(run.id);
      return launch_id === undefined ? [] : [{ ...run, launch_id }];
    }),
  };
}

/** The generator's part of a JSON export, as written in the file. */
export type GeneratorDump = z.infer<typeof generatorDumpSchema>;

const sqlValue = z.union([z.string(), z.number(), z.null()]);

/** Everything the generator holds, read from the database for the JSON export. */
export function dumpGenerator(db: DatabaseSync): GeneratorDump {
  return generatorDumpSchema.parse(
    Object.fromEntries(
      tableNames.map((table) => [
        table,
        db
          // The rowid: the identifier itself, or the order of the Réglages.
          .prepare(`SELECT * FROM ${table} ORDER BY rowid`)
          .all()
          .map((row) =>
            Object.fromEntries(
              Object.entries(row).map(([column, value]) => [
                column,
                jsonColumns[table].includes(column) && typeof value === "string"
                  ? JSON.parse(value)
                  : value,
              ]),
            ),
          ),
      ]),
    ),
  );
}

/**
 * Replaces what the generator holds with a JSON export's, identifiers kept. Validated
 * first: an invalid export writes nothing. The files of the CV are not in it.
 */
export function loadGenerator(db: DatabaseSync, dump: unknown) {
  const data = generatorDumpSchema.parse(dump);
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const table of tableNames.toReversed()) {
      db.exec(`DELETE FROM ${table}`);
    }
    for (const table of tableNames) {
      for (const row of data[table]) {
        const entries = Object.entries(row).map(([column, value]) => [
          column,
          sqlValue.parse(
            jsonColumns[table].includes(column) && value !== null
              ? JSON.stringify(value)
              : value,
          ),
        ]);
        db.prepare(
          `INSERT INTO ${table} (${entries.map(([column]) => column).join(", ")}) VALUES (${entries.map(() => "?").join(", ")})`,
        ).run(...entries.map(([, value]) => value));
      }
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
