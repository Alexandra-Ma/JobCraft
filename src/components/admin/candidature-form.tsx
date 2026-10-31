"use client";

import { useActionState, useEffect, useState } from "react";
import type { CandidatureFormState } from "@/admin/candidature-actions";
import { SelectField, TextField } from "./fields";
import { showToast } from "./toaster";

/** A CV that can go with the Candidature: a draft only while it is to send. */
export type CvChoice = { id: number; name: string; frozen: boolean };

const primary =
  "min-h-11 rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-hover disabled:opacity-60";

const radioClass =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg bg-surface px-3 shadow-[0_0_0_1px_var(--line)] has-checked:shadow-[0_0_0_2px_var(--accent)]";

/**
 * « Créer la Candidature » of an Annonce (ticket 05): its CV (or none), then « à
 * envoyer » or « envoyée » on a date. A draft sent is frozen first: the button says it.
 */
export function CandidatureForm({
  action,
  cvs,
  today,
  setAside = false,
}: {
  action: (
    previous: CandidatureFormState,
    formData: FormData,
  ) => Promise<CandidatureFormState>;
  /** Those written for the Annonce first, then the other frozen or imported ones. */
  cvs: { ofAnnonce: CvChoice[]; others: CvChoice[] };
  today: string;
  /** An Annonce set aside: its Candidature takes it back, « retenue ». */
  setAside?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, { count: 0 });
  const [cvId, setCvId] = useState(String(cvs.ofAnnonce[0]?.id ?? ""));
  const [status, setStatus] = useState<"a-envoyer" | "envoyee">("a-envoyer");
  useEffect(() => {
    if (state.error) showToast("error", state.error);
  }, [state]);

  const chosen = [...cvs.ofAnnonce, ...cvs.others].find(
    (cv) => String(cv.id) === cvId,
  );
  const freezing =
    status === "envoyee" && chosen !== undefined && !chosen.frozen;
  const label = (cv: CvChoice) =>
    cv.frozen ? cv.name : `${cv.name} (brouillon)`;

  return (
    <form
      action={formAction}
      aria-label="Créer la Candidature"
      noValidate
      className="space-y-5"
    >
      <SelectField
        name="cv"
        label="CV transmis"
        defaultValue={cvId}
        onChange={setCvId}
        options={[
          { value: "", label: "Aucun CV" },
          ...cvs.ofAnnonce.map((cv) => ({
            value: String(cv.id),
            label: label(cv),
          })),
          ...cvs.others.map((cv) => ({
            value: String(cv.id),
            label: label(cv),
          })),
        ]}
      />
      <fieldset className="m-0 space-y-2 border-0 p-0">
        <legend className="mb-1 font-medium">Statut</legend>
        <label className={radioClass}>
          <input
            type="radio"
            name="status"
            value="a-envoyer"
            checked={status === "a-envoyer"}
            onChange={() => setStatus("a-envoyer")}
          />
          À envoyer : je la prépare
        </label>
        <label className={radioClass}>
          <input
            type="radio"
            name="status"
            value="envoyee"
            checked={status === "envoyee"}
            onChange={() => setStatus("envoyee")}
          />
          Envoyée
        </label>
      </fieldset>
      {status === "envoyee" ? (
        <TextField
          name="sentAt"
          label="Date d'envoi"
          type="date"
          defaultValue={today}
          errors={state.errors}
          required
        />
      ) : null}
      <p className="text-sm text-muted">
        {freezing
          ? "Ce CV est un brouillon : il sera figé, ses fichiers gardés tels qu'envoyés."
          : chosen && !chosen.frozen
            ? "Le brouillon reste modifiable : vous le figerez en l'envoyant."
            : "L'Annonce passera à « retenue »."}
      </p>
      {setAside ? (
        <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm">
          Cette Annonce est écartée : créer sa Candidature la reprendra et la
          fera passer à « retenue ».
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={primary}>
        {pending
          ? "Enregistrement…"
          : freezing
            ? "Figer le CV et marquer envoyée"
            : "Créer la Candidature"}
      </button>
    </form>
  );
}
