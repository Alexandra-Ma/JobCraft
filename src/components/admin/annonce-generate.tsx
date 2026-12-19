"use client";

import { FilePlus2 } from "lucide-react";
import { useActionState, useEffect, useId } from "react";
import {
  type CvStepState,
  generateFromSavedAnnonceAction,
} from "@/admin/cv-actions";
import { showToast } from "./toaster";

const primary =
  "inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-hover disabled:opacity-60";

const quiet = "min-h-11 font-medium text-accent underline disabled:opacity-60";

/** A refusal is told by a toast; a success opens the CV while it is written. */
function useGenerate() {
  const [state, action, pending] = useActionState<CvStepState, FormData>(
    generateFromSavedAnnonceAction,
    {},
  );
  useEffect(() => {
    if (state.error) showToast("error", state.error);
  }, [state]);
  return { action, pending };
}

/**
 * « Générer un CV » on the page of an Annonce, or of its Candidature still to send
 * (`fromCandidature`): written for the Annonce, without copying it. From the
 * Candidature, the CV takes the place of the one it had; `busy` while its CV is
 * being written; `another` when it has a CV already.
 */
export function GenerateFromAnnonce({
  annonceId,
  fromCandidature = false,
  busy = false,
  another = false,
}: {
  annonceId: number;
  fromCandidature?: boolean;
  busy?: boolean;
  /** The Candidature has a CV already: a quiet link, « Générer un nouveau CV ». */
  another?: boolean;
}) {
  const { action, pending } = useGenerate();
  return (
    <form action={action}>
      <input type="hidden" name="annonce" value={annonceId} />
      {fromCandidature ? (
        <input type="hidden" name="from" value="candidature" />
      ) : null}
      <button
        type="submit"
        disabled={pending || busy}
        className={another ? quiet : primary}
      >
        {another ? null : <FilePlus2 aria-hidden="true" size={16} />}
        {pending
          ? "Lancement…"
          : busy
            ? "Rédaction en cours…"
            : another
              ? "Générer un nouveau CV"
              : "Générer un CV"}
      </button>
    </form>
  );
}

/** An Annonce already saved, chosen in « Nouveau CV » to write a CV for it. */
export function SavedAnnonceForm({
  annonces,
}: {
  annonces: { id: number; label: string }[];
}) {
  const { action, pending } = useGenerate();
  const id = useId();
  return (
    <form
      action={action}
      aria-label="Annonce enregistrée"
      className="space-y-3"
    >
      <label htmlFor={id} className="block font-medium">
        Une Annonce enregistrée
      </label>
      <select
        id={id}
        name="annonce"
        required
        defaultValue=""
        className="min-h-11 w-full max-w-full rounded-lg bg-surface px-3 text-ink shadow-[0_0_0_1px_var(--line)] focus:shadow-[0_0_0_1px_var(--accent)]"
      >
        <option value="" disabled>
          Choisir…
        </option>
        {annonces.map((annonce) => (
          <option key={annonce.id} value={annonce.id}>
            {annonce.label}
          </option>
        ))}
      </select>
      <button type="submit" disabled={pending} className={primary}>
        {pending ? "Lancement…" : "Générer le CV"}
      </button>
    </form>
  );
}
