"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  type ImportPreview,
  maxCsvBytes,
  previewImport,
  runImport,
} from "@/corpus/candidature-import";
import { parisToday } from "@/corpus/candidature-store";
import { corpusStore } from "@/corpus/store";
import { candidaturesPath } from "./sections";
import { requireSession } from "./session";
import { doneParams } from "./usages";

/** Where an import stands: the file read and its preview, until it is imported. */
export type ImportState = {
  count: number;
  /** The text of the file, sent back with « Importer » once previewed. */
  csv?: string;
  fileName?: string;
  preview?: ImportPreview;
  error?: string;
};

const imported = (count: number) =>
  `${count} Candidature${count > 1 ? "s" : ""} importée${count > 1 ? "s" : ""}`;

/**
 * The import of a CSV of Candidatures (ticket 11), in two steps: « Aperçu » reads the
 * file and checks it without writing anything; « Importer » writes everything at once,
 * once nothing is refused, then opens the Liste.
 */
export async function importCandidaturesAction(
  previous: ImportState,
  formData: FormData,
): Promise<ImportState> {
  await requireSession();
  const count = previous.count + 1;
  const db = corpusStore().connection();
  const today = parisToday();

  if (formData.get("intent") === "import") {
    const csv = formData.get("csv");
    if (typeof csv !== "string" || csv === "") {
      return { count, error: "Choisissez d'abord un fichier." };
    }
    const done = runImport(db, csv, today);
    if (!done.ok) {
      return {
        ...previous,
        count,
        preview: done.preview,
        error: "Le fichier a des erreurs : rien n'a été importé.",
      };
    }
    refresh();
    redirect(
      `${candidaturesPath}?${doneParams.created}=${encodeURIComponent(imported(done.count))}`,
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { count, error: "Choisissez un fichier CSV." };
  }
  if (file.size > maxCsvBytes) {
    return {
      count,
      error: "Fichier trop lourd : 512 Ko au maximum.",
    };
  }
  const csv = await file.text();
  return {
    count,
    csv,
    fileName: file.name,
    preview: previewImport(db, csv, today),
  };
}
