"use client";

import { Upload } from "lucide-react";
import { useActionState, useEffect } from "react";
import type { ImportState } from "@/admin/candidature-import-actions";
import type { ImportRow } from "@/corpus/candidature-import";
import type {
  CandidatureStatus,
  CandidatureType,
} from "@/corpus/candidature-store";
import { showToast } from "./toaster";

const primary =
  "inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-hover disabled:opacity-60";
const secondary =
  "inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

const day = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Paris",
});
const dayOf = (date: string) => day.format(new Date(`${date}T12:00:00`));

/**
 * The import of a CSV (ticket 11): the file chosen, then its preview (the lines to
 * create, the errors line by line, the duplicates skipped), then « Importer », only
 * once nothing is refused.
 */
export function ImportCandidaturesForm({
  action,
  labels,
}: {
  action: (previous: ImportState, formData: FormData) => Promise<ImportState>;
  /** The French names of the types and statuses: the stores stay on the server. */
  labels: {
    types: Record<CandidatureType, string>;
    statuses: Record<CandidatureStatus, string>;
  };
}) {
  const label = (row: ImportRow) =>
    [row.title, row.recipient].filter(Boolean).join(" · ") ||
    labels.types[row.type];
  const [state, formAction, pending] = useActionState(action, { count: 0 });
  useEffect(() => {
    if (state.error) showToast("error", state.error);
  }, [state]);
  const preview = state.preview;
  const ready =
    preview !== undefined &&
    preview.errors.length === 0 &&
    preview.rows.length > 0;

  return (
    <div className="space-y-6">
      <form action={formAction} aria-label="Fichier CSV" className="space-y-3">
        <label htmlFor="import-file" className="block font-medium">
          Fichier CSV
        </label>
        <input
          id="import-file"
          name="file"
          type="file"
          accept=".csv,text/csv"
          required
          className="block w-full max-w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-surface file:px-5 file:font-medium file:text-ink file:shadow-[0_0_0_1px_var(--line)]"
        />
        <button
          type="submit"
          name="intent"
          value="preview"
          disabled={pending}
          className={secondary}
        >
          <Upload aria-hidden="true" size={16} />
          {pending ? "Lecture…" : "Voir l'aperçu"}
        </button>
      </form>

      {preview ? (
        <section aria-labelledby="apercu" className="space-y-4">
          <h2 id="apercu" className="text-lg font-semibold">
            Aperçu{state.fileName ? ` de ${state.fileName}` : ""}
          </h2>

          {preview.errors.length > 0 ? (
            <div
              role="alert"
              className="space-y-2 rounded-xl bg-surface p-4 shadow-[0_0_0_2px_var(--error)]"
            >
              <p className="m-0 font-semibold">
                {preview.errors.length}&nbsp;erreur
                {preview.errors.length > 1 ? "s" : ""} : rien ne sera importé
                avant correction du fichier.
              </p>
              <ul className="m-0 list-disc space-y-1 pl-5">
                {preview.errors.map((error) => (
                  <li key={`${error.line}-${error.field}-${error.message}`}>
                    Ligne {error.line}, {error.field}&nbsp;: {error.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {preview.duplicates.length > 0 ? (
            <div className="space-y-2 rounded-xl bg-accent-soft p-4">
              <p className="m-0 font-semibold">
                {preview.duplicates.length}&nbsp;doublon
                {preview.duplicates.length > 1 ? "s" : ""} ignoré
                {preview.duplicates.length > 1 ? "s" : ""} (même destinataire,
                même poste, même date d'envoi) :
              </p>
              <ul className="m-0 list-disc space-y-1 pl-5">
                {preview.duplicates.map((duplicate) => (
                  <li key={duplicate.line}>
                    Ligne {duplicate.line}&nbsp;: {duplicate.label}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="text-muted">
            {preview.rows.length === 0
              ? "Aucune Candidature à importer."
              : `${preview.rows.length} Candidature${preview.rows.length > 1 ? "s" : ""} à importer :`}
          </p>
          {preview.rows.length > 0 ? (
            <ul className="m-0 list-none space-y-2 p-0">
              {preview.rows.map((row) => (
                <li
                  key={row.line}
                  className="space-y-1 rounded-xl bg-surface px-4 py-3 shadow-[0_0_0_1px_var(--line)]"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <strong className="font-semibold [overflow-wrap:anywhere]">
                      {label(row)}
                    </strong>
                    <span className="text-xs text-muted">Ligne {row.line}</span>
                  </span>
                  <span className="block text-[13px] text-muted">
                    {[
                      labels.types[row.type],
                      row.sentAt ? `envoyée le ${dayOf(row.sentAt)}` : "",
                      row.annonceId !== undefined
                        ? "Annonce déjà enregistrée"
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <span className="inline-block rounded-full bg-neutral px-2 py-0.5 text-xs font-medium text-muted">
                    {labels.statuses[row.status]} le {dayOf(row.statusAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          <form action={formAction} aria-label="Importer">
            <input type="hidden" name="csv" value={state.csv ?? ""} />
            <button
              type="submit"
              name="intent"
              value="import"
              disabled={pending || !ready}
              className={primary}
            >
              {pending
                ? "Import…"
                : `Importer ${preview.rows.length} Candidature${preview.rows.length > 1 ? "s" : ""}`}
            </button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
