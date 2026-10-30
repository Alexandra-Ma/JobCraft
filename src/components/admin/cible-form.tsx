"use client";

import { useActionState } from "react";
import { type CibleFormState, generateCvAction } from "@/admin/cv-actions";
import { TextField } from "./fields";
import { fieldsInError, useSubmissionToast } from "./toaster";

/**
 * The Cible a CV is written for: the job aimed at, its keywords, the company.
 * `unavailable`: why no generation is possible (no Provider, no key), said at once.
 */
export function CibleForm({ unavailable }: { unavailable?: string }) {
  const [state, action, pending] = useActionState<CibleFormState, FormData>(
    generateCvAction,
    {},
  );
  // A refused submission is told by a toast; a field's error stays beside it.
  useSubmissionToast(
    state,
    state.errors
      ? { kind: "error", message: state.errors[""] ?? fieldsInError }
      : undefined,
  );
  return (
    <form action={action} noValidate aria-label="Cible" className="space-y-6">
      <TextField
        name="title"
        label="Poste visé"
        defaultValue={state.values?.title ?? ""}
        errors={state.errors}
        required
      />
      <TextField
        name="keywords"
        label="Mots-clés (facultatif)"
        hint="Un par ligne, ou séparés par des virgules."
        defaultValue={state.values?.keywords ?? ""}
        errors={state.errors}
        multiline
      />
      <TextField
        name="company"
        label="Entreprise (facultatif)"
        defaultValue={state.values?.company ?? ""}
        errors={state.errors}
      />
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
        >
          {pending ? "Génération…" : "Générer le CV"}
        </button>
        {/* Not an outcome: why nothing can be generated now, said at once. */}
        <output className={unavailable ? "text-error" : "text-muted"}>
          {unavailable ??
            (pending ? "Rédaction du CV à partir du Corpus…" : "")}
        </output>
      </div>
    </form>
  );
}
