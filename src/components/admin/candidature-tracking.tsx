"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import {
  type ChangeState,
  type CvChangeState,
  undoChangeAction,
} from "@/admin/candidature-tracking-actions";
import { valueAt } from "@/admin/form";
import { candidatureStatusTones, toneClasses } from "@/admin/status-tones";
import type { CandidatureStatus } from "@/corpus/candidature-store";
import { type EntryAction, EntryForm } from "./entry-form";
import { inputClass, TextField } from "./fields";
import { showToast } from "./toaster";

type ChangeAction = (
  previous: ChangeState,
  formData: FormData,
) => Promise<ChangeState>;

type Option = { value: string; label: string };

/**
 * Tells how a change of status or a Relance ended: done, with « Annuler » for as long
 * as the server allows it (ADR 0006: the only deletion in the Journal); refused, why.
 */
export function tellChange(state: ChangeState, undoMs: number) {
  if (state.error) showToast("error", state.error);
  const done = state.done;
  if (!done) return;
  showToast("success", done.message, {
    lasts: undoMs,
    action: {
      label: "Annuler",
      run: async () => {
        const { ok } = await undoChangeAction(done.eventId);
        showToast(
          ok ? "success" : "error",
          ok
            ? "Changement annulé."
            : "Trop tard pour annuler : changez le statut de nouveau.",
        );
      },
    },
  });
}

/** `tellChange` once for each new answer of a form. */
export function useChangeToast(state: ChangeState, undoMs: number) {
  const told = useRef(state.count);
  useEffect(() => {
    if (told.current === state.count) return;
    told.current = state.count;
    tellChange(state, undoMs);
  });
}

/** Told before a Candidature leaves without a CV: it warns, it does not block. */
export function NoCvWarning() {
  return (
    <p
      role="note"
      className="rounded-lg bg-accent-soft px-3 py-2 text-sm font-medium text-accent"
    >
      Aucun CV sur cette Candidature : une fois envoyée, vous ne pourrez plus en
      ajouter.
    </p>
  );
}

/**
 * The status of a Candidature in the Liste: chosen at once, dated today; « Annuler »
 * undoes a wrong choice. A draft CV is frozen from the Candidature's page only.
 */
export function ListStatusMenu({
  action,
  current,
  statuses,
  label,
  undoMs,
  bare = false,
}: {
  action: ChangeAction;
  current: CandidatureStatus;
  statuses: Option[];
  /** The Candidature, as named in the list. */
  label: string;
  undoMs: number;
  /** Without the room of a card of the Liste: on a card of the Kanban. */
  bare?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, { count: 0 });
  useChangeToast(state, undoMs);
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={form}
      action={formAction}
      className={bare ? undefined : "px-2.5 pb-2"}
    >
      <label htmlFor={id} className="sr-only">
        Statut de « {label} »
      </label>
      <select
        id={id}
        name="status"
        value={current}
        disabled={pending}
        onChange={(event) => {
          if (event.currentTarget.value !== current) {
            form.current?.requestSubmit();
          }
        }}
        className={`min-h-9 max-w-full rounded-full px-3 text-xs font-semibold focus:shadow-[0_0_0_2px_var(--accent)] ${toneClasses[candidatureStatusTones[current]]}`}
      >
        {statuses.map((status) => (
          <option key={status.value} value={status.value}>
            {status.label}
          </option>
        ))}
      </select>
    </form>
  );
}

/**
 * « Changer de CV », while the Candidature is to send: the CV chosen in the list is
 * joined at once, « Aucun CV » takes it away. A wrong choice is chosen again.
 */
export function CvChangeForm({
  action,
  current,
  cvs,
}: {
  action: (
    previous: CvChangeState,
    formData: FormData,
  ) => Promise<CvChangeState>;
  current: string;
  cvs: Option[];
}) {
  const [state, formAction, pending] = useActionState(action, { count: 0 });
  const told = useRef(state.count);
  useEffect(() => {
    if (told.current === state.count) return;
    told.current = state.count;
    if (state.done) showToast("success", state.done);
    if (state.error) showToast("error", state.error);
  });
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={form}
      action={formAction}
      aria-label="Changer le CV"
      className="flex min-w-0 flex-1 basis-64 flex-wrap items-center gap-x-3 gap-y-1"
    >
      <label htmlFor={id} className="font-medium text-ink">
        Changer de CV
      </label>
      <select
        id={id}
        name="cv"
        value={current}
        disabled={pending}
        onChange={(event) => {
          if (event.currentTarget.value !== current) {
            form.current?.requestSubmit();
          }
        }}
        className={`${inputClass} min-w-0 flex-1 basis-40`}
      >
        <option value="">Aucun CV</option>
        {cvs.map((cv) => (
          <option key={cv.value} value={cv.value}>
            {cv.label}
          </option>
        ))}
      </select>
    </form>
  );
}

/** The free notes of a Candidature: contacts, exchanges, impressions. */
export function NotesForm({
  action,
  notes,
}: {
  action: EntryAction;
  notes: string;
}) {
  return (
    <EntryForm
      action={action}
      initial={{ notes }}
      label="Notes"
      languages={false}
      savedMessage="Notes enregistrées."
      fields={(values, errors) => (
        <TextField
          name="notes"
          label="Notes"
          hint="Privées : un contact, un échange, une impression."
          defaultValue={valueAt(values, "notes")}
          errors={errors}
          multiline
          rows={5}
        />
      )}
    />
  );
}
